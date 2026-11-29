using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Enums;

namespace FlowForge.Core.Services;

public static class ReminderCalculator
{
    private static DateTime NormalizeToUtc(DateTime v) =>
        v.Kind == DateTimeKind.Local ? v.ToUniversalTime() : DateTime.SpecifyKind(v, DateTimeKind.Utc);

    public static bool IsDue(ProjectTask task, DateTime utcNow)
    {
        if (task.Status == ProjectTaskStatus.Completed) return false;
        if (!task.ScheduleDateTime.HasValue) return false;

        var normalizedNow = NormalizeToUtc(utcNow);
        var scheduledUtc = NormalizeToUtc(task.ScheduleDateTime.Value);

        if (scheduledUtc > normalizedNow) return false;

        if (task.LastRemindedScheduleAt.HasValue)
        {
            var lastUtc = NormalizeToUtc(task.LastRemindedScheduleAt.Value);
            if (lastUtc == scheduledUtc) return false;
        }

        return true;
    }

    public static DateTime ComputeNextOccurrenceUtc(DateTime scheduledUtc, int intervalDays, DateTime utcNow)
    {
        var normalizedScheduled = NormalizeToUtc(scheduledUtc);
        if (intervalDays <= 0)
        {
            return normalizedScheduled;
        }

        var normalizedNow = NormalizeToUtc(utcNow);
        var elapsedDays = Math.Max(0d, (normalizedNow - normalizedScheduled).TotalDays);
        var steps = Math.Max(1L, (long)Math.Floor(elapsedDays / intervalDays) + 1L);
        var next = normalizedScheduled.AddDays(steps * intervalDays);
        if (next <= normalizedNow)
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
