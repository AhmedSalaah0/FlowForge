using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;

namespace FlowForge.Core.Hubs
{
    [Authorize]
    public class NotificationHub(ILogger<NotificationHub> logger, IProjectRepository projectRepository) : Hub
    {
        public override async Task OnConnectedAsync()
        {
            logger.LogInformation("Client connected: {ConnectionId}", Context.ConnectionId);
            await base.OnConnectedAsync();
        }

        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            logger.LogInformation("Client disconnected: {ConnectionId}, Error: {Error}",
                Context.ConnectionId, exception?.Message);
            await base.OnDisconnectedAsync(exception);
        }

        public async Task JoinProjectGroup(Guid projectId)
        {
            if (projectId == Guid.Empty || !Guid.TryParse(Context.UserIdentifier, out var userId))
            {
                throw new HubException("Invalid project or user context.");
            }

            var project = await projectRepository.GetProjectById(projectId);
            var member = project != null
                ? ProjectAccessGuard.GetAcceptedMember(project.ProjectMembers, userId)
                : null;

            if (member == null)
            {
                throw new HubException("Access denied.");
            }

            await Groups.AddToGroupAsync(Context.ConnectionId, $"project-{projectId}");
        }

        public async Task LeaveProjectGroup(Guid projectId)
        {
            if (projectId != Guid.Empty)
            {
                await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"project-{projectId}");
            }
        }
    }
}
