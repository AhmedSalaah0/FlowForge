using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.IdentityEntities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.Enums;
using FlowForge.Core.ServiceContracts;
using FlowForge.Core.Services;
using FluentAssertions;
using Moq;

namespace FlowForge.ServiceTests;

public class TaskPermissionTests
{
    private readonly Mock<ITaskRepository> _taskRepo = new();
    private readonly Mock<IProjectService> _projectService = new();
    private readonly Mock<INotificationService> _notificationService = new();
    private readonly Mock<ISectionRepository> _sectionRepo = new();
    private readonly Mock<IProjectRepository> _projectRepo = new();
    private readonly Mock<IProjectMemberRepository> _memberRepo = new();
    private readonly TaskService _taskService;
    private readonly ProjectMemberService _projectMemberService;

    private readonly Guid _projectId = Guid.NewGuid();
    private readonly Guid _sectionId = Guid.NewGuid();
    private readonly Guid _creatorId = Guid.NewGuid();
    private readonly Guid _moderatorId = Guid.NewGuid();
    private readonly Guid _assignedMemberId = Guid.NewGuid();
    private readonly Guid _unassignedMemberId = Guid.NewGuid();
    private readonly Guid _pendingUserId = Guid.NewGuid();
    private readonly Guid _outsiderId = Guid.NewGuid();

    public TaskPermissionTests()
    {
        _taskService = new TaskService(_taskRepo.Object, _projectService.Object, _notificationService.Object, _sectionRepo.Object);
        _projectMemberService = new ProjectMemberService(
            _projectRepo.Object,
            _memberRepo.Object,
            _notificationService.Object,
            Mock.Of<Microsoft.AspNetCore.SignalR.IHubContext<FlowForge.Core.Hubs.NotificationHub>>());

        _sectionRepo.Setup(s => s.GetProjectSectionById(_sectionId))
            .ReturnsAsync(new ProjectSection { SectionId = _sectionId, ProjectId = _projectId, SectionName = "General" });
        _notificationService.Setup(n => n.SendNotification(It.IsAny<Notification>())).ReturnsAsync(true);
    }

    private ProjectResponse BuildProject(ProjectVisibility visibility = ProjectVisibility.Private)
    {
        var members = new List<ProjectMember>
        {
            new() { ProjectId = _projectId, MemberId = _creatorId, MemberRole = ProjectRole.Creator, MembershipStatus = MembershipStatus.ACCEPTED, Member = new ApplicationUser { Id = _creatorId, PersonName = "Creator" } },
            new() { ProjectId = _projectId, MemberId = _moderatorId, MemberRole = ProjectRole.Moderator, MembershipStatus = MembershipStatus.ACCEPTED, Member = new ApplicationUser { Id = _moderatorId, PersonName = "Moderator" } },
            new() { ProjectId = _projectId, MemberId = _assignedMemberId, MemberRole = ProjectRole.Member, MembershipStatus = MembershipStatus.ACCEPTED, Member = new ApplicationUser { Id = _assignedMemberId, PersonName = "AssignedMember" } },
            new() { ProjectId = _projectId, MemberId = _unassignedMemberId, MemberRole = ProjectRole.Member, MembershipStatus = MembershipStatus.ACCEPTED, Member = new ApplicationUser { Id = _unassignedMemberId, PersonName = "UnassignedMember" } },
            new() { ProjectId = _projectId, MemberId = _pendingUserId, MemberRole = ProjectRole.Moderator, MembershipStatus = MembershipStatus.PENDING, Member = new ApplicationUser { Id = _pendingUserId, PersonName = "PendingMod" } },
        };

        return new ProjectResponse
        {
            ProjectId = _projectId,
            ProjectTitle = "FlowForge v2",
            CreatedById = _creatorId,
            SelectedColor = "#5e6ad2",
            ProjectVisibility = visibility,
            ProjectMembers = members
        };
    }

    [Theory]
    [InlineData("unassigned")]
    [InlineData("pending")]
    [InlineData("outsider")]
    public async Task AddTask_NonManagers_ShouldThrowUnauthorized(string actor)
    {
        var userId = actor switch
        {
            "unassigned" => _unassignedMemberId,
            "pending" => _pendingUserId,
            _ => _outsiderId
        };

        _projectService.Setup(p => p.GetProjectById(userId, _projectId))
            .ReturnsAsync(BuildProject(ProjectVisibility.Public));

        var act = async () => await _taskService.AddTask(userId, new TaskAddRequest
        {
            ProjectId = _projectId,
            SectionId = _sectionId,
            Title = "Blocked task"
        });

        await act.Should().ThrowAsync<UnauthorizedAccessException>();
    }

    [Fact]
    public async Task AddTask_Moderator_ShouldAppendOrderAndSucceed()
    {
        _projectService.Setup(p => p.GetProjectById(_moderatorId, _projectId)).ReturnsAsync(BuildProject());
        _taskRepo.Setup(r => r.GetMaxTaskOrderInSectionAsync(_projectId, _sectionId)).ReturnsAsync(2048m);
        _taskRepo.Setup(r => r.CreateTask(It.IsAny<ProjectTask>())).ReturnsAsync((ProjectTask t) => t);

        var res = await _taskService.AddTask(_moderatorId, new TaskAddRequest
        {
            ProjectId = _projectId,
            SectionId = _sectionId,
            Title = "New Task"
        });

        res.Order.Should().Be(3072m);
    }

    [Fact]
    public async Task UpdateTaskStatus_AssignedMemberCompletesTask_ShouldSucceedAndNotifyCreator()
    {
        var taskId = Guid.NewGuid();
        var project = BuildProject();
        _projectService.Setup(p => p.GetProjectById(_assignedMemberId, _projectId)).ReturnsAsync(project);
        _taskRepo.Setup(r => r.GetTaskById(_projectId, taskId, true)).ReturnsAsync(new ProjectTask
        {
            TaskId = taskId,
            ProjectId = _projectId,
            SectionId = _sectionId,
            Title = "Ship fix",
            AssigneeId = _assignedMemberId,
            Status = ProjectTaskStatus.In_Progress
        });
        _taskRepo.Setup(r => r.UpdateTaskStatus(_projectId, taskId, ProjectTaskStatus.Completed)).ReturnsAsync(true);

        var ok = await _taskService.UpdateTaskStatus(new TaskUpdateStatus
        {
            ProjectId = _projectId,
            TaskId = taskId,
            Status = "Completed"
        }, _assignedMemberId);

        ok.Should().BeTrue();
        _notificationService.Verify(n => n.SendNotification(It.Is<Notification>(notif =>
            notif.ReceiverId == _creatorId &&
            notif.NotificationType == NotificationType.INFO &&
            notif.Message.Contains("Ship fix"))), Times.Once);
    }

    [Fact]
    public async Task UpdateTaskStatus_AssignedMemberMovesToInProgress_ShouldNotNotifyCreator()
    {
        var taskId = Guid.NewGuid();
        _projectService.Setup(p => p.GetProjectById(_assignedMemberId, _projectId)).ReturnsAsync(BuildProject());
        _taskRepo.Setup(r => r.GetTaskById(_projectId, taskId, true)).ReturnsAsync(new ProjectTask
        {
            TaskId = taskId,
            ProjectId = _projectId,
            AssigneeId = _assignedMemberId,
            Status = ProjectTaskStatus.Pending
        });
        _taskRepo.Setup(r => r.UpdateTaskStatus(_projectId, taskId, ProjectTaskStatus.In_Progress)).ReturnsAsync(true);

        await _taskService.UpdateTaskStatus(new TaskUpdateStatus
        {
            ProjectId = _projectId,
            TaskId = taskId,
            Status = "In_Progress"
        }, _assignedMemberId);

        _notificationService.Verify(n => n.SendNotification(It.IsAny<Notification>()), Times.Never);
    }

    [Fact]
    public async Task UpdateTaskStatus_UnassignedMember_ShouldThrowUnauthorized()
    {
        var taskId = Guid.NewGuid();
        _projectService.Setup(p => p.GetProjectById(_unassignedMemberId, _projectId)).ReturnsAsync(BuildProject());
        _taskRepo.Setup(r => r.GetTaskById(_projectId, taskId, true)).ReturnsAsync(new ProjectTask
        {
            TaskId = taskId,
            ProjectId = _projectId,
            AssigneeId = _assignedMemberId,
            Status = ProjectTaskStatus.Pending
        });

        var act = async () => await _taskService.UpdateTaskStatus(new TaskUpdateStatus
        {
            ProjectId = _projectId,
            TaskId = taskId,
            Status = "Completed"
        }, _unassignedMemberId);

        await act.Should().ThrowAsync<UnauthorizedAccessException>();
    }

    [Fact]
    public async Task AssignTask_NullMemberId_ShouldUnassignWithoutNotification()
    {
        var taskId = Guid.NewGuid();
        var task = new ProjectTask { TaskId = taskId, ProjectId = _projectId, AssigneeId = _assignedMemberId, Title = "T1" };
        _projectService.Setup(p => p.GetProjectById(_creatorId, _projectId)).ReturnsAsync(BuildProject());
        _taskRepo.Setup(r => r.GetTaskById(_projectId, taskId, true)).ReturnsAsync(task);
        _taskRepo.Setup(r => r.AssignTask(task, null)).ReturnsAsync(task);

        await _taskService.AssignTask(new AssignTaskRequest
        {
            ProjectId = _projectId,
            TaskId = taskId,
            UserId = _creatorId,
            MemberId = null
        });

        _taskRepo.Verify(r => r.AssignTask(task, null), Times.Once);
        _notificationService.Verify(n => n.SendNotification(It.IsAny<Notification>()), Times.Never);
    }

    [Fact]
    public async Task SendJoinRequest_ModeratorInvitingModeratorOrCreator_ShouldThrowUnauthorized()
    {
        var project = new Project { ProjectId = _projectId, CreatedById = _creatorId, ProjectTitle = "FF" };
        var members = BuildProject().ProjectMembers!.ToList();
        _projectRepo.Setup(r => r.GetProjectById(_projectId)).ReturnsAsync(project);
        _projectRepo.Setup(r => r.GetProjectMembers(_projectId)).ReturnsAsync(members);

        var modInvitesMod = async () => await _projectMemberService.SendJoinRequest(new ProjectJoinRequest
        {
            ProjectId = _projectId,
            AddingUserId = _moderatorId,
            AddedUserId = Guid.NewGuid(),
            MemberRole = ProjectRole.Moderator
        });
        await modInvitesMod.Should().ThrowAsync<UnauthorizedAccessException>();

        var creatorInvitesCreator = async () => await _projectMemberService.SendJoinRequest(new ProjectJoinRequest
        {
            ProjectId = _projectId,
            AddingUserId = _creatorId,
            AddedUserId = Guid.NewGuid(),
            MemberRole = ProjectRole.Creator
        });
        await creatorInvitesCreator.Should().ThrowAsync<UnauthorizedAccessException>();
    }

    [Fact]
    public async Task RemoveProjectMember_ModeratorRemovingModerator_ShouldThrowUnauthorized()
    {
        var otherModId = Guid.NewGuid();
        var members = BuildProject().ProjectMembers!.ToList();
        members.Add(new ProjectMember { ProjectId = _projectId, MemberId = otherModId, MemberRole = ProjectRole.Moderator, MembershipStatus = MembershipStatus.ACCEPTED });
        _projectRepo.Setup(r => r.GetProjectMembers(_projectId)).ReturnsAsync(members);

        var act = async () => await _projectMemberService.RemoveProjectMember(_projectId, otherModId, _moderatorId);
        await act.Should().ThrowAsync<UnauthorizedAccessException>();
    }
}
