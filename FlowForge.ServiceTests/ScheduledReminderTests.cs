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

    [Fact]
    public void IsDue_BoundaryExactNow_ReturnsTrue()
    {
        var now = new DateTime(2026, 11, 25, 12, 0, 0, DateTimeKind.Utc);
        var task = new ProjectTask
        {
            Status = ProjectTaskStatus.Pending,
            ScheduleDateTime = now,
            LastRemindedScheduleAt = null
        };

        ReminderCalculator.IsDue(task, now).Should().BeTrue();
    }

    [Fact]
    public void IsDue_LocalAndUnspecifiedDateTimes_NormalizesConsistently()
    {
        var utcNow = new DateTime(2026, 11, 25, 12, 0, 0, DateTimeKind.Utc);
        var localNow = utcNow.ToLocalTime();

        var localPastTask = new ProjectTask
        {
            Status = ProjectTaskStatus.Pending,
            ScheduleDateTime = utcNow.AddMinutes(-10).ToLocalTime(),
            LastRemindedScheduleAt = null
        };
        ReminderCalculator.IsDue(localPastTask, localNow).Should().BeTrue();

        var localAlreadyRemindedTask = new ProjectTask
        {
            Status = ProjectTaskStatus.Pending,
            ScheduleDateTime = utcNow.AddMinutes(-10).ToLocalTime(),
            LastRemindedScheduleAt = utcNow.AddMinutes(-10)
        };
        ReminderCalculator.IsDue(localAlreadyRemindedTask, utcNow).Should().BeFalse();

        var unspecifiedTask = new ProjectTask
        {
            Status = ProjectTaskStatus.Pending,
            ScheduleDateTime = new DateTime(2026, 11, 25, 11, 55, 0, DateTimeKind.Unspecified),
            LastRemindedScheduleAt = null
        };
        ReminderCalculator.IsDue(unspecifiedTask, new DateTime(2026, 11, 25, 12, 0, 0, DateTimeKind.Unspecified)).Should().BeTrue();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-7)]
    public void ComputeNextOccurrenceUtc_NonPositiveInterval_ReturnsNormalizedUtcScheduled(int intervalDays)
    {
        var unspecifiedScheduled = new DateTime(2026, 11, 1, 9, 0, 0, DateTimeKind.Unspecified);
        var utcNow = new DateTime(2026, 11, 10, 9, 0, 0, DateTimeKind.Utc);

        var result = ReminderCalculator.ComputeNextOccurrenceUtc(unspecifiedScheduled, intervalDays, utcNow);

        result.Should().Be(new DateTime(2026, 11, 1, 9, 0, 0, DateTimeKind.Utc));
        result.Kind.Should().Be(DateTimeKind.Utc);
    }

    [Fact]
    public void ComputeNextOccurrenceUtc_BoundaryScheduledEqualsNowAndLocalKind_AdvancesByOneIntervalInUtc()
    {
        var utcNow = new DateTime(2026, 11, 1, 9, 0, 0, DateTimeKind.Utc);
        var localScheduled = utcNow.ToLocalTime();
        var localNow = utcNow.ToLocalTime();

        var next = ReminderCalculator.ComputeNextOccurrenceUtc(localScheduled, 7, localNow);

        next.Should().Be(utcNow.AddDays(7));
        next.Kind.Should().Be(DateTimeKind.Utc);
    }
}
