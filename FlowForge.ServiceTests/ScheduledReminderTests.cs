using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Enums;
using FlowForge.Core.Services;
using FluentAssertions;

namespace FlowForge.ServiceTests;

public class ScheduledReminderTests
{
    [Fact]
    public void IsDue_PendingTaskAtOrBeforeNowAndNotYetReminded_ReturnsTrue()
    {
        var now = new DateTime(2026, 11, 25, 12, 0, 0, DateTimeKind.Utc);
        var task = new ProjectTask
        {
            Status = ProjectTaskStatus.Pending,
            ScheduleDateTime = now.AddMinutes(-5),
            LastRemindedScheduleAt = null
        };

        ReminderCalculator.IsDue(task, now).Should().BeTrue();
    }

    [Fact]
    public void IsDue_AlreadyRemindedForSameTimestamp_ReturnsFalse()
    {
        var now = new DateTime(2026, 11, 25, 12, 0, 0, DateTimeKind.Utc);
        var scheduled = now.AddMinutes(-5);
        var task = new ProjectTask
        {
            Status = ProjectTaskStatus.In_Progress,
            ScheduleDateTime = scheduled,
            LastRemindedScheduleAt = scheduled
        };

        ReminderCalculator.IsDue(task, now).Should().BeFalse();
    }

    [Fact]
    public void IsDue_CompletedTask_ReturnsFalse()
    {
        var now = new DateTime(2026, 11, 25, 12, 0, 0, DateTimeKind.Utc);
        var task = new ProjectTask
        {
            Status = ProjectTaskStatus.Completed,
            ScheduleDateTime = now.AddHours(-1),
            LastRemindedScheduleAt = null
        };

        ReminderCalculator.IsDue(task, now).Should().BeFalse();
    }

    [Fact]
    public void IsDue_RescheduledToNewTimestamp_ReturnsTrue()
    {
        var now = new DateTime(2026, 11, 25, 12, 0, 0, DateTimeKind.Utc);
        var task = new ProjectTask
        {
            Status = ProjectTaskStatus.Pending,
            ScheduleDateTime = now.AddMinutes(-1),
            LastRemindedScheduleAt = now.AddDays(-1)
        };

        ReminderCalculator.IsDue(task, now).Should().BeTrue();
    }

    [Theory]
    [InlineData(1, 0, 1)]
    [InlineData(7, 10, 14)]
    [InlineData(14, 15, 28)]
    [InlineData(30, 61, 90)]
    public void ComputeNextOccurrenceUtc_HandlesSingleAndMultiPeriodIdleGaps(int intervalDays, int daysOverdue, int expectedAddedDays)
    {
        var scheduled = new DateTime(2026, 11, 1, 9, 0, 0, DateTimeKind.Utc);
        var utcNow = scheduled.AddDays(daysOverdue).AddMinutes(1);

        var next = ReminderCalculator.ComputeNextOccurrenceUtc(scheduled, intervalDays, utcNow);

        next.Should().Be(scheduled.AddDays(expectedAddedDays));
        next.Should().BeAfter(utcNow);
        next.Kind.Should().Be(DateTimeKind.Utc);
    }

    [Fact]
    public void ResolveRecipientId_UsesAssigneeElseProjectCreator()
    {
        var assigneeId = Guid.NewGuid();
        var creatorId = Guid.NewGuid();

        ReminderCalculator.ResolveRecipientId(assigneeId, creatorId).Should().Be(assigneeId);
        ReminderCalculator.ResolveRecipientId(null, creatorId).Should().Be(creatorId);
        ReminderCalculator.ResolveRecipientId(Guid.Empty, creatorId).Should().Be(creatorId);
    }
}
