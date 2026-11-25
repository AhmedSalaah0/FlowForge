using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Enums;

namespace FlowForge.Core.Services;

public static class ReminderCalculator
{
    public static bool IsDue(ProjectTask task, DateTime utcNow)
    {
        if (task.Status == ProjectTaskStatus.Completed) return false;
        if (!task.ScheduleDateTime.HasValue) return false;

        var scheduledUtc = task.ScheduleDateTime.Value.Kind == DateTimeKind.Utc
            ? task.ScheduleDateTime.Value
            : DateTime.SpecifyKind(task.ScheduleDateTime.Value, DateTimeKind.Utc);

        if (scheduledUtc > utcNow) return false;

        if (task.LastRemindedScheduleAt.HasValue)
        {
            var lastUtc = task.LastRemindedScheduleAt.Value.Kind == DateTimeKind.Utc
                ? task.LastRemindedScheduleAt.Value
                : DateTime.SpecifyKind(task.LastRemindedScheduleAt.Value, DateTimeKind.Utc);
            if (lastUtc == scheduledUtc) return false;
        }

        return true;
    }

    public static DateTime ComputeNextOccurrenceUtc(DateTime scheduledUtc, int intervalDays, DateTime utcNow)
    {
        if (intervalDays <= 0)
        {
            return scheduledUtc;
        }

        var normalizedScheduled = scheduledUtc.Kind == DateTimeKind.Utc
            ? scheduledUtc
            : DateTime.SpecifyKind(scheduledUtc, DateTimeKind.Utc);

        var elapsedDays = Math.Max(0d, (utcNow - normalizedScheduled).TotalDays);
        var steps = Math.Max(1L, (long)Math.Floor(elapsedDays / intervalDays) + 1L);
        var next = normalizedScheduled.AddDays(steps * intervalDays);
        if (next <= utcNow)
        {
            next = next.AddDays(intervalDays);
        }

        return next;
    }

    public static Guid ResolveRecipientId(Guid? assigneeId, Guid projectCreatorId)
    {
        return assigneeId.HasValue && assigneeId.Value != Guid.Empty
            ? assigneeId.Value
            : projectCreatorId;
    }
}
