using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.Enums;
using FlowForge.Core.ServiceContracts;
using FlowForge.Core.Services;
using FluentAssertions;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Moq;
using System.Net;
using System.Text;

namespace FlowForge.ServiceTests;

public class AIServiceTests
{
    private readonly Mock<ITaskRepository> _taskRepo = new();
    private readonly Mock<IProjectService> _projectService = new();
    private readonly Mock<INotificationService> _notificationService = new();
    private readonly IMemoryCache _memoryCache = new MemoryCache(new MemoryCacheOptions());
    private readonly IConfiguration _config;

    private readonly Guid _projectId = Guid.NewGuid();
    private readonly Guid _creatorId = Guid.NewGuid();
    private readonly Guid _memberId = Guid.NewGuid();
    private readonly Guid _existingSectionId = Guid.NewGuid();
    private readonly Guid _existingTaskId = Guid.NewGuid();

    public AIServiceTests()
    {
        _config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["OpenRouterApiKey"] = "test-key",
                ["OpenRouter:Model"] = "test-model"
            })
            .Build();

        var project = new ProjectResponse
        {
            ProjectId = _projectId,
            CreatedById = _creatorId,
            SelectedColor = "#5e6ad2",
            ProjectMembers =
            [
                new ProjectMember { ProjectId = _projectId, MemberId = _creatorId, MemberRole = ProjectRole.Creator, MembershipStatus = MembershipStatus.ACCEPTED },
                new ProjectMember { ProjectId = _projectId, MemberId = _memberId, MemberRole = ProjectRole.Member, MembershipStatus = MembershipStatus.ACCEPTED }
            ]
        };

        _projectService.Setup(p => p.GetProjectById(_creatorId, _projectId)).ReturnsAsync(project);
        _projectService.Setup(p => p.GetProjectById(_memberId, _projectId)).ReturnsAsync(project);
        _taskRepo.Setup(r => r.GetProjectBoardAsync(_projectId)).ReturnsAsync(new TaskBoardViewModel
        {
            ProjectId = _projectId,
            ProjectTitle = "Demo",
            Sections = [new BoardSectionDto { SectionId = _existingSectionId, SectionName = "General" }],
            Tasks = [new BoardTaskDto { TaskId = _existingTaskId, SectionId = _existingSectionId, Title = "Existing" }]
        });
    }

    private AIService BuildService(HttpMessageHandler handler)
    {
        return new AIService(new HttpClient(handler), _config, _taskRepo.Object, _projectService.Object, _notificationService.Object, _memoryCache);
    }

    [Fact]
    public async Task PreviewAsync_MemberRole_ShouldThrowUnauthorized()
    {
        var svc = BuildService(new StubHttpHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)));
        var act = async () => await svc.PreviewAsync(_projectId, _memberId, "Create backend API tasks");
        await act.Should().ThrowAsync<UnauthorizedAccessException>();
    }

    [Fact]
    public async Task PreviewAsync_FencedJsonWithHallucinatedIds_StripsFencesAndDropsInvalidIds()
    {
        var fakePayload = $$"""
        ```json
        [
          {
            "sectionAction": "Edit",
            "sectionId": "{{Guid.NewGuid()}}",
            "sectionName": "Hallucinated Section",
            "tasks": []
          },
          {
            "sectionAction": "Create",
            "sectionId": null,
            "sectionName": "Backend",
            "tasks": [
              { "taskAction": "Create", "taskId": null, "title": "Build API", "description": "REST", "status": "Pending" },
              { "taskAction": "Delete", "taskId": "{{Guid.NewGuid()}}", "title": "Ghost Task", "description": "", "status": "Pending" }
            ]
          }
        ]
        ```
        """;

        var openRouterJson = System.Text.Json.JsonSerializer.Serialize(new
        {
            choices = new[] { new { message = new { content = fakePayload } } }
        });

        var svc = BuildService(new StubHttpHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(openRouterJson, Encoding.UTF8, "application/json")
        }));

        var res = await svc.PreviewAsync(_projectId, _creatorId, "Plan backend API work for v2");

        res.IsClarification.Should().BeFalse();
        res.Sections.Should().HaveCount(1);
        res.Sections[0].SectionName.Should().Be("Backend");
        res.Sections[0].ClientTempId.Should().NotBeNullOrWhiteSpace();
        res.Sections[0].Tasks.Should().HaveCount(1);
        res.Sections[0].Tasks[0].Title.Should().Be("Build API");
    }

    [Fact]
    public async Task PreviewAsync_Timeout_ReturnsFriendlyClarification()
    {
        var svc = BuildService(new StubHttpHandler(_ => throw new TaskCanceledException("Timed out")));
        var res = await svc.PreviewAsync(_projectId, _creatorId, "Generate full sprint backlog");

        res.IsClarification.Should().BeTrue();
        res.Reply.Should().Contain("timed out");
    }

    [Fact]
    public async Task ApplyAsync_ValidOperations_CallsBatchAndNotifiesBoardChanged()
    {
        var expected = new AiApplyResult { SectionsCreated = 1, TasksCreated = 2 };
        var ops = new List<AiSectionOperationDto>
        {
            new()
            {
                SectionAction = AiAction.CREATE,
                ClientTempId = "new-sec-1",
                SectionName = "QA",
                Tasks =
                [
                    new() { TaskAction = AiAction.CREATE, Title = "Write tests", Status = ProjectTaskStatus.Pending },
                    new() { TaskAction = AiAction.CREATE, Title = "Verify UI", Status = ProjectTaskStatus.In_Progress }
                ]
            }
        };

        _taskRepo.Setup(r => r.ApplyAiBatchAsync(_projectId, _creatorId, ops)).ReturnsAsync(expected);

        var svc = BuildService(new StubHttpHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)));
        var res = await svc.ApplyAsync(_projectId, _creatorId, ops);

        res.Should().Be(expected);
        _notificationService.Verify(n => n.NotifyBoardChanged(_projectId), Times.Once);
    }

    private sealed class StubHttpHandler(Func<HttpRequestMessage, HttpResponseMessage> handler) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            return Task.FromResult(handler(request));
        }
    }
}
