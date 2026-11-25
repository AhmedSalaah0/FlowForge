using AutoFixture;
using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.Enums;
using FlowForge.Core.Hubs;
using FlowForge.Core.ServiceContracts;
using FlowForge.Core.Services;
using FluentAssertions;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore.ChangeTracking.Internal;
using Moq;

namespace FlowForge.ServiceTests
{
    public class ProjectMemberServiceTest
    {
        private readonly IProjectMemberService projectMemberService;
        private readonly Mock<IProjectMemberRepository> projectMemberRepository;
        private readonly Mock<IProjectRepository> projectRepository;
        private readonly Mock<INotificationService> notificationService;

        private readonly Mock<IHubContext<NotificationHub>> hubContextMock;
        private readonly Mock<IClientProxy> clientProxyMock;
        private readonly Mock<IHubClients> hubClientsMock;
        private readonly Mock<IGroupManager> groupManagerMock;
        private readonly IFixture _fixure;

        public ProjectMemberServiceTest()
        {
            hubContextMock = new Mock<IHubContext<NotificationHub>>();
            hubClientsMock = new Mock<IHubClients>();
            clientProxyMock = new Mock<IClientProxy>();
            groupManagerMock = new Mock<IGroupManager>();

            hubClientsMock.Setup(c => c.All).Returns(clientProxyMock.Object);
            hubContextMock.Setup(c => c.Clients).Returns(hubClientsMock.Object);
            hubContextMock.Setup(c => c.Groups).Returns(groupManagerMock.Object);

            projectRepository = new Mock<IProjectRepository>();
            projectMemberRepository = new Mock<IProjectMemberRepository>();
            notificationService = new Mock<INotificationService>();

            projectMemberService = new ProjectMemberService(projectRepository.Object, projectMemberRepository.Object, notificationService.Object, hubContextMock.Object);
            _fixure = new Fixture();
            _fixure.Behaviors.OfType<ThrowingRecursionBehavior>().ToList()
                .ForEach(b => _fixure.Behaviors.Remove(b));
            _fixure.Behaviors.Add(new OmitOnRecursionBehavior());
        }
        [Fact]
        public async Task SendJoinRequest_NullRequest_ThrowArgumentNullException()
        {
            ProjectJoinRequest? request = null;

            Func<Task> act = async () => await projectMemberService.SendJoinRequest(request);
            await act.Should().ThrowAsync<ArgumentNullException>();
        }

        [Fact]
        public async Task SendJoinRequest_EmptyProjectId_ThrowArgumentException()
        {
            ProjectJoinRequest request = _fixure.Build<ProjectJoinRequest>().With(p => p.ProjectId, Guid.Empty).Create();

            Func<Task> act = async() => await projectMemberService.SendJoinRequest(request);

            await act.Should().ThrowAsync<ArgumentException>();
        }

        [Fact]
        public async Task SendJoinRequest_AlreadyExist_ReturnFalse()
        {
            var creatorId = Guid.NewGuid();
            var project = _fixure.Build<Project>().With(p => p.CreatedById, creatorId).With(p => p.ProjectMembers, []).Create();
            ProjectMember creator = new()
            {
                ProjectId = project.ProjectId,
                MemberId = creatorId,
                MemberRole = ProjectRole.Creator,
                MembershipStatus = MembershipStatus.ACCEPTED
            };
            ProjectMember member = _fixure.Build<ProjectMember>()
                .With(m => m.ProjectId, project.ProjectId)
                .With(m => m.MemberRole, ProjectRole.Member)
                .With(m => m.MembershipStatus, MembershipStatus.ACCEPTED)
                .Create();

            projectRepository.Setup(m => m.GetProjectById(project.ProjectId))
                .ReturnsAsync(project);

            projectRepository.Setup(m => m.GetProjectMembers(member.ProjectId))
                .ReturnsAsync([creator, member]);

            notificationService.Setup(n => n.SendNotification(It.IsAny<Notification>()))
                .ReturnsAsync(true);

            var act = async () => await projectMemberService.SendJoinRequest(new ProjectJoinRequest
            {
                ProjectId = member.ProjectId,
                AddedUserId = member.MemberId ?? Guid.Empty,
                AddingUserId = creatorId,
                MemberRole = ProjectRole.Member
            });

            var result = await act();

            result.Should().BeFalse();
        }

        [Fact]
        public async Task SendJoinRequest_ValidInput_ReturnTrue()
        {
            var project = _fixure.Build<Project>().With(p => p.ProjectMembers, []).Create();
            var projectJoinRequest = _fixure.Build<ProjectJoinRequest>()
                .With(r => r.ProjectId, project.ProjectId)
                .With(r => r.MemberRole, ProjectRole.Member)
                .Create();

            ProjectMember existingCreator = new ProjectMember()
            {
                MemberId = projectJoinRequest.AddingUserId,
                ProjectId = projectJoinRequest.ProjectId,
                MemberRole = ProjectRole.Creator,
                MembershipStatus = MembershipStatus.ACCEPTED
            };

            projectRepository.Setup(m => m.GetProjectById(project.ProjectId))
                .ReturnsAsync(project);

            projectRepository.Setup(m => m.GetProjectMembers(project.ProjectId))
                .ReturnsAsync([existingCreator]);

            notificationService.Setup(n => n.SendNotification(It.IsAny<Notification>()))
                .ReturnsAsync(true);

            var act = async () => await projectMemberService.SendJoinRequest(projectJoinRequest);

            var result = await act();

            result.Should().BeTrue();
        }

    }
}
