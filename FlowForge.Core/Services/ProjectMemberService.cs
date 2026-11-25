using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.Enums;
using FlowForge.Core.Hubs;
using FlowForge.Core.ServiceContracts;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using System;

namespace FlowForge.Core.Services
{
    public class ProjectMemberService(IProjectRepository projectRepository, IProjectMemberRepository projectMemberRepository, INotificationService notificationService, IHubContext<NotificationHub> notificationHub) : IProjectMemberService
    {
        public async Task<bool> SendJoinRequest(ProjectJoinRequest projectJoinRequest)
        {
            ArgumentNullException.ThrowIfNull(projectJoinRequest);

            if (projectJoinRequest.ProjectId == Guid.Empty)
            {
                throw new ArgumentException("Invalid Project.");
            }

            var existingProject = await projectRepository.GetProjectById(projectJoinRequest.ProjectId);
            if (existingProject == null)
            {
                throw new ArgumentException("Project not found.");
            }

            var projectMembers = await projectRepository.GetProjectMembers(projectJoinRequest.ProjectId);
            var existingMember = projectMembers.FirstOrDefault(pm => pm.MemberId == projectJoinRequest.AddedUserId);

            if (existingMember != null)
            {
                if (existingMember.MembershipStatus != MembershipStatus.REJECTED)
                {
                    return false;
                }

                existingMember.MembershipStatus = MembershipStatus.PENDING;
                existingMember.MemberRole = projectJoinRequest.MemberRole;
                await projectMemberRepository.UpdateProjectMember(existingMember);
            }
            else
            {
                var projectMember = new ProjectMember
                {
                    MemberId = projectJoinRequest.AddedUserId,
                    MemberRole = projectJoinRequest.MemberRole,
                    ProjectId = projectJoinRequest.ProjectId,
                    MembershipStatus = MembershipStatus.PENDING
                };
                await projectMemberRepository.AddProjectMember(projectMember);
            }

            var notification = new Notification
            {
                NotificationId = Guid.NewGuid(),
                SenderId = projectJoinRequest.AddingUserId,
                ReceiverId = projectJoinRequest.AddedUserId,
                ProjectId = projectJoinRequest.ProjectId,
                Message = $"You have been invited to join the project {existingProject.ProjectTitle}.",
                NotificationType = NotificationType.JOIN_REQUEST
            };

            return await notificationService.SendNotification(notification);
        }
        public async Task<bool> RemoveProjectMember(Guid projectId, Guid memberId, Guid userId)
        {
            if (projectId == Guid.Empty || memberId == Guid.Empty || userId == Guid.Empty)
            {
                throw new ArgumentException("Invalid Remove Attempts");
            }
            var projectMembers = await projectRepository.GetProjectMembers(projectId);

            var memberToRemove = projectMembers.FirstOrDefault(pm => pm.MemberId == memberId && pm.ProjectId == projectId)
                ?? throw new ArgumentException("Member not found in the project.");

            if (projectMembers.Any(pm => pm.MemberId == userId && pm.ProjectId == projectId && pm.MemberRole == ProjectRole.Member) && userId != memberId)
            {
                throw new UnauthorizedAccessException("Only admin and moderator can remove members from the project.");
            }

            if (memberToRemove.MemberRole == ProjectRole.Creator)
            {
                throw new UnauthorizedAccessException("Cannot remove the project creator.");
            }

            await projectMemberRepository.RemoveProjectMember(memberToRemove);
            await notificationService.DeleteAllUserProjectNotifications(memberId, projectId);

            var projectTitle = memberToRemove.Project?.ProjectTitle ?? "the project";
            var memberName = memberToRemove.Member?.PersonName ?? "A member";
            var creatorId = memberToRemove.Project?.CreatedById;

            if (userId == memberId)
            {
                if (creatorId.HasValue && creatorId.Value != userId)
                {
                    await notificationService.SendNotification(new Notification
                    {
                        NotificationId = Guid.NewGuid(),
                        SenderId = userId,
                        ReceiverId = creatorId.Value,
                        ProjectId = projectId,
                        Message = $"{memberName} left the project {projectTitle}.",
                        NotificationType = NotificationType.INFO
                    });
                }
            }
            else
            {
                await notificationService.SendNotification(new Notification
                {
                    NotificationId = Guid.NewGuid(),
                    SenderId = userId,
                    ReceiverId = memberId,
                    ProjectId = projectId,
                    Message = $"You have been removed from the project {projectTitle}.",
                    NotificationType = NotificationType.INFO
                });

                if (creatorId.HasValue && userId != creatorId.Value)
                {
                    await notificationService.SendNotification(new Notification
                    {
                        NotificationId = Guid.NewGuid(),
                        SenderId = userId,
                        ReceiverId = creatorId.Value,
                        ProjectId = projectId,
                        Message = $"{memberName} has been removed from the project {projectTitle}.",
                        NotificationType = NotificationType.INFO
                    });
                }
            }

            return true;
        }
        public async Task<bool> AcceptProjectMember(Guid projectId, Guid userId)
        {
            if (projectId == Guid.Empty || userId == Guid.Empty)
            {
                throw new ArgumentException("Invalid project or user ID.");
            }
            var projectMember = await projectRepository.GetProjectMemberById(projectId, userId);
            if (projectMember == null)
            {
                throw new ArgumentException("Project member not found.");
            }
            if (projectMember.MembershipStatus != MembershipStatus.PENDING)
            {
                throw new InvalidOperationException("Invitation is no longer pending.");
            }

            await projectMemberRepository.AcceptProjectMember(projectMember);
            var notification = (await notificationService.GetNotifications(userId))?
                .FirstOrDefault(t => t.ProjectId == projectId && t.ReceiverId == userId && t.NotificationType == NotificationType.JOIN_REQUEST);

            var projectTitle = projectMember.Project?.ProjectTitle ?? "the project";
            var memberName = projectMember.Member?.PersonName ?? "A user";
            if (projectMember.Project != null)
            {
                await notificationService.SendNotification(new Notification
                {
                    NotificationId = Guid.NewGuid(),
                    SenderId = userId,
                    ReceiverId = projectMember.Project.CreatedById,
                    ProjectId = projectId,
                    Message = $"{memberName} has accepted the invitation to join {projectTitle}.",
                    NotificationType = NotificationType.INFO
                });
            }

            if (notification != null)
            {
                notification.NotificationType = NotificationType.INFO;
                notification.Message = $"You have joined the project {projectTitle}.";
                await notificationService.EditNotification(notification);
            }

            return true;
        }

        public async Task<bool> RejectProjectMember(Guid projectId, Guid userId)
        {
            if (projectId == Guid.Empty || userId == Guid.Empty)
            {
                throw new ArgumentException("Invalid project or user ID.");
            }
            var projectMember = await projectRepository.GetProjectMemberById(projectId, userId);
            if (projectMember == null)
            {
                throw new ArgumentException("Project member not found.");
            }
            if (projectMember.MembershipStatus != MembershipStatus.PENDING)
            {
                throw new InvalidOperationException("Invitation is no longer pending.");
            }

            var projectTitle = projectMember.Project?.ProjectTitle ?? "the project";
            var memberName = projectMember.Member?.PersonName ?? "A user";
            var creatorId = projectMember.Project?.CreatedById;

            await projectMemberRepository.DeleteProjectMember(projectMember);
            var notification = (await notificationService.GetNotifications(userId))?
                .FirstOrDefault(t => t.ProjectId == projectId && t.ReceiverId == userId && t.NotificationType == NotificationType.JOIN_REQUEST);

            if (creatorId.HasValue)
            {
                await notificationService.SendNotification(new Notification
                {
                    NotificationId = Guid.NewGuid(),
                    SenderId = userId,
                    ReceiverId = creatorId.Value,
                    ProjectId = projectId,
                    Message = $"{memberName} declined the invitation to join {projectTitle}.",
                    NotificationType = NotificationType.INFO
                });
            }

            if (notification != null)
            {
                notification.NotificationType = NotificationType.INFO;
                notification.Message = $"You declined the invitation to join {projectTitle}.";
                await notificationService.EditNotification(notification);
            }
            return true;
        }
    }
}