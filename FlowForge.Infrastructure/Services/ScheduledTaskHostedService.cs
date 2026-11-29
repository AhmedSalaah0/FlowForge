using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Enums;
using FlowForge.Core.Hubs;
using FlowForge.Core.Services;
using FlowForge.Infrastructure.DatabaseContext;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using System.Data;

namespace FlowForge.Infrastructure.Services;

public sealed class ScheduledTaskHostedService(
    IServiceScopeFactory scopeFactory,
    IHubContext<NotificationHub> hubContext,
    ILogger<ScheduledTaskHostedService> logger) : BackgroundService
{
    private const int BatchLimit = 100;
    private const int MaxBatchesPerTick = 5;
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(60);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Yield();
        await RunTickSafeAsync(stoppingToken);

        using var timer = new PeriodicTimer(PollInterval);
        try
        {
            while (!stoppingToken.IsCancellationRequested && await timer.WaitForNextTickAsync(stoppingToken))
            {
                await RunTickSafeAsync(stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Normal shutdown
        }
    }

    private async Task RunTickSafeAsync(CancellationToken ct)
    {
        try
        {
            await ProcessDueTasksAsync(ct);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            // Normal shutdown
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error in ScheduledTaskHostedService tick.");
        }
    }

    public async Task ProcessDueTasksAsync(CancellationToken ct = default)
    {
        var utcNow = DateTime.UtcNow;

        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

        var attemptedTaskIds = new HashSet<Guid>();

        for (int batch = 0; batch < MaxBatchesPerTick && !ct.IsCancellationRequested; batch++)
        {
            var candidates = await db.Tasks
                .AsNoTracking()
                .Where(t =>
                    !attemptedTaskIds.Contains(t.TaskId) &&
                    t.ScheduleDateTime != null &&
                    t.ScheduleDateTime <= utcNow &&
                    (t.LastRemindedScheduleAt == null || t.LastRemindedScheduleAt != t.ScheduleDateTime) &&
                    t.Status != ProjectTaskStatus.Completed)
                .OrderBy(t => t.ScheduleDateTime)
                .Take(BatchLimit)
                .Select(t => new
                {
                    t.TaskId,
                    t.Title,
                    t.ProjectId,
                    ProjectTitle = t.Project != null ? t.Project.ProjectTitle : "Project",
                    ProjectCreatorId = t.Project != null ? t.Project.CreatedById : Guid.Empty,
                    t.AssigneeId,
                    DueAt = t.ScheduleDateTime!.Value,
                    t.IsRecurring,
                    t.RecurringInterval
                })
                .ToListAsync(ct);

            if (candidates.Count == 0)
            {
                break;
            }

            foreach (var candidate in candidates)
            {
                if (ct.IsCancellationRequested) break;
                attemptedTaskIds.Add(candidate.TaskId);
                if (candidate.ProjectCreatorId == Guid.Empty) continue;

                try
                {
                    var dueAt = DateTime.SpecifyKind(candidate.DueAt, DateTimeKind.Utc);
                    var nextSchedule = (candidate.IsRecurring && candidate.RecurringInterval > 0)
                        ? ReminderCalculator.ComputeNextOccurrenceUtc(dueAt, candidate.RecurringInterval, utcNow)
                        : dueAt;

                    await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

                    int claimed = await db.Tasks
                        .Where(t =>
                            t.TaskId == candidate.TaskId &&
                            t.ScheduleDateTime == dueAt &&
                            (t.LastRemindedScheduleAt == null || t.LastRemindedScheduleAt != dueAt) &&
                            t.Status != ProjectTaskStatus.Completed)
                        .ExecuteUpdateAsync(setters => setters
                            .SetProperty(t => t.LastRemindedScheduleAt, dueAt)
                            .SetProperty(t => t.ScheduleDateTime, nextSchedule), ct);

                    if (claimed == 0)
                    {
                        await tx.RollbackAsync(CancellationToken.None);
                        continue;
                    }

                    var receiverId = ReminderCalculator.ResolveRecipientId(candidate.AssigneeId, candidate.ProjectCreatorId);
                    var notification = new Notification
                    {
                        NotificationId = Guid.NewGuid(),
                        NotificationType = NotificationType.REMINDER,
                        ReceiverId = receiverId,
                        SenderId = null,
                        ProjectId = candidate.ProjectId,
                        CreatedAt = utcNow,
                        IsRead = false,
                        Message = $"Reminder: '{candidate.Title}' in {candidate.ProjectTitle} is due."
                    };

                    db.Notifications.Add(notification);
                    await db.SaveChangesAsync(ct);
                    await tx.CommitAsync(ct);

                    try
                    {
                        await hubContext.Clients.User(receiverId.ToString())
                            .SendAsync("ReceiveNotification", new
                            {
                                notification.NotificationId,
                                notification.Message,
                                notification.SenderId,
                                notification.ReceiverId,
                                notification.ProjectId,
                                notification.NotificationType,
                                notification.IsRead,
                                CreatedAt = DateTime.SpecifyKind(notification.CreatedAt, DateTimeKind.Utc).ToString("O")
                            }, ct);

                        if (nextSchedule != dueAt)
                        {
                            await hubContext.Clients.Group($"project-{candidate.ProjectId}")
                                .SendAsync("BoardChanged", new { projectId = candidate.ProjectId }, ct);
                        }
                    }
                    catch (Exception signalEx)
                    {
                        logger.LogWarning(signalEx, "Failed to push SignalR reminder for task {TaskId}.", candidate.TaskId);
                    }
                }
                catch (Exception ex)
                {
                    logger.LogError(ex, "Failed processing scheduled reminder for task {TaskId}.", candidate.TaskId);
                }
                finally
                {
                    db.ChangeTracker.Clear();
                }
            }

            if (candidates.Count < BatchLimit)
            {
                break;
            }
        }
    }
}
