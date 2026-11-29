using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.Enums;
using FlowForge.Core.ServiceContracts;
using FluentAssertions;
using Microsoft.EntityFrameworkCore.Storage;
using Moq;

namespace FlowForge.ServiceTests;

public class ReorderTaskServiceTests
{
    private readonly Mock<ITaskRepository> _taskRepo = new();
    private readonly Mock<ISectionRepository> _sectionRepo = new();
    private readonly Mock<IProjectService> _projectService = new();
    private readonly ReorderTaskService _service;

    private readonly Guid _projectId = Guid.NewGuid();
    private readonly Guid _sectionId = Guid.NewGuid();
    private readonly Guid _otherSectionId = Guid.NewGuid();
    private readonly Guid _moderatorId = Guid.NewGuid();
    private readonly Guid _memberId = Guid.NewGuid();

    public ReorderTaskServiceTests()
    {
        _service = new ReorderTaskService(_taskRepo.Object, _sectionRepo.Object, _projectService.Object);
        _taskRepo.Setup(r => r.BeginTransactionAsync()).ReturnsAsync(Mock.Of<IDbContextTransaction>());
        _sectionRepo.Setup(s => s.GetProjectSectionById(_sectionId))
            .ReturnsAsync(new ProjectSection { SectionId = _sectionId, ProjectId = _projectId });
        _sectionRepo.Setup(s => s.GetProjectSectionById(_otherSectionId))
            .ReturnsAsync(new ProjectSection { SectionId = _otherSectionId, ProjectId = Guid.NewGuid() });

        var project = new ProjectResponse
        {
            ProjectId = _projectId,
            CreatedById = Guid.NewGuid(),
            SelectedColor = "#5e6ad2",
            ProjectMembers =
            [
                new ProjectMember { ProjectId = _projectId, MemberId = _moderatorId, MemberRole = ProjectRole.Moderator, MembershipStatus = MembershipStatus.ACCEPTED },
                new ProjectMember { ProjectId = _projectId, MemberId = _memberId, MemberRole = ProjectRole.Member, MembershipStatus = MembershipStatus.ACCEPTED }
            ]
        };
        _projectService.Setup(p => p.GetProjectById(_moderatorId, _projectId)).ReturnsAsync(project);
        _projectService.Setup(p => p.GetProjectById(_memberId, _projectId)).ReturnsAsync(project);
    }

    [Fact]
    public async Task ReorderTask_MemberRole_ShouldThrowUnauthorized()
    {
        var act = async () => await _service.ReorderTask(new ReorderRequest
        {
            ProjectId = _projectId,
            SectionId = _sectionId,
            TaskId = Guid.NewGuid()
        }, _memberId);

        await act.Should().ThrowAsync<UnauthorizedAccessException>();
    }

    [Fact]
    public async Task ReorderTask_CrossProjectSection_ShouldThrowArgumentException()
    {
        var act = async () => await _service.ReorderTask(new ReorderRequest
        {
            ProjectId = _projectId,
            SectionId = _otherSectionId,
            TaskId = Guid.NewGuid()
        }, _moderatorId);

        await act.Should().ThrowAsync<ArgumentException>();
    }

    [Fact]
    public async Task ReorderTask_BetweenNeighbors_ShouldRoundMidpointToTwoDecimals()
    {
        var task = new ProjectTask { TaskId = Guid.NewGuid(), ProjectId = _projectId, SectionId = _sectionId, Order = 4096m };
        var prev = new ProjectTask { TaskId = Guid.NewGuid(), ProjectId = _projectId, SectionId = _sectionId, Order = 1024.05m };
        var next = new ProjectTask { TaskId = Guid.NewGuid(), ProjectId = _projectId, SectionId = _sectionId, Order = 1024.20m };

        _taskRepo.Setup(r => r.GetTaskById(_projectId, task.TaskId, true)).ReturnsAsync(task);
        _taskRepo.Setup(r => r.GetTaskById(_projectId, prev.TaskId, false)).ReturnsAsync(prev);
        _taskRepo.Setup(r => r.GetTaskById(_projectId, next.TaskId, false)).ReturnsAsync(next);
        _taskRepo.Setup(r => r.GetSectionTasksOrderedAsync(_projectId, _sectionId)).ReturnsAsync([prev, next, task]);

        var ok = await _service.ReorderTask(new ReorderRequest
        {
            ProjectId = _projectId,
            SectionId = _sectionId,
            TaskId = task.TaskId,
            PrevTaskId = prev.TaskId,
            NextTaskId = next.TaskId
        }, _moderatorId);

        ok.Should().BeTrue();
        task.Order.Should().Be(1024.13m);
    }

    [Fact]
    public async Task ReorderTask_SmallGapWithMoreThanTenTasks_ShouldRebalanceFullSection()
    {
        var tasks = Enumerable.Range(1, 12).Select(i => new ProjectTask
        {
            TaskId = Guid.NewGuid(),
            ProjectId = _projectId,
            SectionId = _sectionId,
            Order = i == 1 ? 1024.00m : (i == 2 ? 1024.05m : i * 1024m)
        }).ToList();

        var movedTask = tasks[11];
        var prev = tasks[0];
        var next = tasks[1];

        _taskRepo.Setup(r => r.GetTaskById(_projectId, movedTask.TaskId, true)).ReturnsAsync(movedTask);
        _taskRepo.Setup(r => r.GetTaskById(_projectId, prev.TaskId, false)).ReturnsAsync(prev);
        _taskRepo.Setup(r => r.GetTaskById(_projectId, next.TaskId, false)).ReturnsAsync(next);
        _taskRepo.Setup(r => r.GetSectionTasksOrderedAsync(_projectId, _sectionId)).ReturnsAsync(tasks);

        await _service.ReorderTask(new ReorderRequest
        {
            ProjectId = _projectId,
            SectionId = _sectionId,
            TaskId = movedTask.TaskId,
            PrevTaskId = prev.TaskId,
            NextTaskId = next.TaskId
        }, _moderatorId);

        // Full 12-task section was rebalanced to 1024 * index, so prev=1024, next=2048 -> midpoint 1536
        prev.Order.Should().Be(1024m);
        next.Order.Should().Be(2048m);
        tasks[10].Order.Should().Be(11264m);
        movedTask.Order.Should().Be(1536m);
    }

    [Fact]
    public async Task ReorderTask_SidebarDropNoNeighbors_ShouldAppendAfterMaxOrder()
    {
        var existingSectionId = Guid.NewGuid();
        var task = new ProjectTask { TaskId = Guid.NewGuid(), ProjectId = _projectId, SectionId = existingSectionId, Order = 1024m };
        var targetExisting = new ProjectTask { TaskId = Guid.NewGuid(), ProjectId = _projectId, SectionId = _sectionId, Order = 2048m };

        _taskRepo.Setup(r => r.GetTaskById(_projectId, task.TaskId, true)).ReturnsAsync(task);
        _taskRepo.Setup(r => r.GetSectionTasksOrderedAsync(_projectId, _sectionId)).ReturnsAsync([targetExisting]);
        _taskRepo.Setup(r => r.GetMaxTaskOrderInSectionAsync(_projectId, _sectionId)).ReturnsAsync(2048m);

        await _service.ReorderTask(new ReorderRequest
        {
            ProjectId = _projectId,
            SectionId = _sectionId,
            TaskId = task.TaskId,
            PrevTaskId = null,
            NextTaskId = null
        }, _moderatorId);

        task.SectionId.Should().Be(_sectionId);
        task.Order.Should().Be(3072m);
    }

    [Fact]
    public async Task ReorderTask_ReversedNeighbors_ShouldThrowArgumentException()
    {
        var task = new ProjectTask { TaskId = Guid.NewGuid(), ProjectId = _projectId, SectionId = _sectionId, Order = 4096m };
        var prev = new ProjectTask { TaskId = Guid.NewGuid(), ProjectId = _projectId, SectionId = _sectionId, Order = 2048m };
        var next = new ProjectTask { TaskId = Guid.NewGuid(), ProjectId = _projectId, SectionId = _sectionId, Order = 1024m };

        _taskRepo.Setup(r => r.GetTaskById(_projectId, task.TaskId, true)).ReturnsAsync(task);
        _taskRepo.Setup(r => r.GetTaskById(_projectId, prev.TaskId, false)).ReturnsAsync(prev);
        _taskRepo.Setup(r => r.GetTaskById(_projectId, next.TaskId, false)).ReturnsAsync(next);

        var act = async () => await _service.ReorderTask(new ReorderRequest
        {
            ProjectId = _projectId,
            SectionId = _sectionId,
            TaskId = task.TaskId,
            PrevTaskId = prev.TaskId,
            NextTaskId = next.TaskId
        }, _moderatorId);

        await act.Should().ThrowAsync<ArgumentException>()
            .WithMessage("*PrevTaskId must precede NextTaskId*");
    }
}
