using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Enums;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.ServiceContracts;
using FlowForge.Core.Domain.IdentityEntities;
using System.Text.RegularExpressions;

namespace FlowForge.Core.Services
{
    public partial class ProjectService(IProjectRepository projectRepository, IProjectMemberService projectMemberService) : IProjectService
    {
        [GeneratedRegex("^#[0-9A-Fa-f]{6}$")]
        private static partial Regex HexColorRegex();

        private static string ValidateHexColor(string? color)
        {
            if (string.IsNullOrWhiteSpace(color) || !HexColorRegex().IsMatch(color))
            {
                throw new ArgumentException("SelectedColor must be a valid 6-digit hex color (e.g. #5e6ad2).", nameof(color));
            }
            return color;
        }

        public async Task<ProjectResponse> CreateProject(ProjectAddRequest? groupAddRequest)
        {
            ArgumentNullException.ThrowIfNull(groupAddRequest);
            if (groupAddRequest.CreatedById == Guid.Empty)
            {
                throw new ArgumentException(nameof(groupAddRequest.CreatedById));
            }

            groupAddRequest.SelectedColor = ValidateHexColor(groupAddRequest.SelectedColor);
            groupAddRequest.CreatedAt = DateTime.UtcNow;
            Project project = groupAddRequest.ToProject();
            project.ProjectId = Guid.NewGuid();
            var projectMember = new ProjectMember
            {
                ProjectId = project.ProjectId,
                MemberId = groupAddRequest.CreatedById,
                Project = project,
                MemberRole = ProjectRole.Creator,
                MembershipStatus = MembershipStatus.ACCEPTED
            };
            project.ProjectMembers.Add(projectMember);
            project.Sections.Add(new ProjectSection
            {
                SectionId = Guid.NewGuid(),
                ProjectId = project.ProjectId,
                SectionName = "General",
                CreatedById = groupAddRequest.CreatedById
            });
            var group = await projectRepository.CreateProject(project);
            return project.ToProjectResponse(groupAddRequest.CreatedById);
        }

        public async Task<List<ProjectResponse>> GetProjects(Guid userId)
        {
            if (userId == Guid.Empty)
            {
                throw new ArgumentException("UserId is Empty", nameof(userId));
            }

            List<Project>? projects = await projectRepository.GetProjects(userId);
            return [.. projects.Select(p => p.ToProjectResponse(userId))];
        }

        public async Task<ProjectResponse> GetProjectById(Guid userId, Guid? projectId)
        {
            if (projectId == Guid.Empty || userId == Guid.Empty)
            {
                throw new ArgumentException("projectId or userId is Empty");
            }
            var project = await projectRepository.GetProjectById(projectId) ?? throw new KeyNotFoundException("projectId or userId is invalid");
            var accepted = ProjectAccessGuard.GetAcceptedMember(project.ProjectMembers, userId);
            if (accepted == null && project.ProjectVisibility == ProjectVisibility.Private)
            {
                throw new UnauthorizedAccessException("You do not have access to this project");
            }
            return project.ToProjectResponse(userId);
        }
        public async Task<ProjectResponse> UpdateProject(Guid? projectId, ProjectUpdateRequest projectUpdateRequest)
        {
            ArgumentNullException.ThrowIfNull(projectUpdateRequest);
            var project = await projectRepository.GetProjectById(projectId)
                ?? throw new KeyNotFoundException("Project not found.");

            ProjectAccessGuard.RequireManager(project.ToProjectResponse(projectUpdateRequest.UserId), projectUpdateRequest.UserId);

            projectUpdateRequest.SelectedColor = ValidateHexColor(projectUpdateRequest.SelectedColor);
            var updated = await projectRepository.UpdateProject(project.ProjectId, projectUpdateRequest.ToProject())
                ?? throw new InvalidOperationException("Failed to update project.");
            return updated.ToProjectResponse(projectUpdateRequest.UserId);
        }
        public async Task<bool> DeleteProject(Guid userId, Guid projectId)
        {
            if (projectId == Guid.Empty) return false;

            var project = await projectRepository.GetProjectById(projectId);
            if (project == null) return false;

            if (project.CreatedById != userId)
            {
                throw new UnauthorizedAccessException("Only the project creator can delete this project.");
            }

            return await projectRepository.DeleteProject(project);
        }

        public async Task<bool> LeaveProject(Guid userId, Guid projectId)
        {
            if (projectId == Guid.Empty || userId == Guid.Empty) return false;

            var project = await projectRepository.GetProjectById(projectId);
            if (project == null) return false;

            if (project.CreatedById == userId)
            {
                throw new InvalidOperationException("The project creator cannot leave the project. Delete it instead.");
            }

            return await projectMemberService.RemoveProjectMember(projectId, userId, userId);
        }
        public Task<IEnumerable<ProjectMember>> GetProjectMembers(Guid? projectId)
        {
            if (projectId == null)
            {
                throw new ArgumentNullException(nameof(projectId));
            }
            return projectRepository.GetProjectMembers(projectId);
        }

        public async Task<ProjectMember> GetProjectMember(Guid? projectId, Guid memberId)
        {
            if (projectId == Guid.Empty)
            {
                throw new ArgumentNullException();
            }
            var projectMember = await projectRepository.GetProjectMemberById(projectId, memberId);
            return projectMember == null ? throw new ArgumentException(nameof(projectId)) : projectMember;
        }

        public async Task<bool> AddProjectMember(ProjectMemberAddRequest projectMemberAddRequest)
        {
            ArgumentNullException.ThrowIfNull(projectMemberAddRequest);
            return await projectMemberService.JoinPublicProject(projectMemberAddRequest.MemberId, projectMemberAddRequest.ProjectId);
        }

        public async Task<ProjectResponse> ChangeVisibility(ChangeVisibilityRequest changeVisibilityRequest)
        {
            if (!Enum.TryParse<ProjectVisibility>(changeVisibilityRequest.ProjectVisibility, true, out var newVisibility))
            {
                throw new ArgumentException("Invalid visibility value", nameof(changeVisibilityRequest.ProjectVisibility));
            }
            var project = await projectRepository.GetProjectById(changeVisibilityRequest.ProjectId) ?? throw new ArgumentException("Project not found", nameof(changeVisibilityRequest.ProjectId));

            var callerId = changeVisibilityRequest.UserId ?? Guid.Empty;
            ProjectAccessGuard.RequireManager(project.ToProjectResponse(callerId), callerId);

            var updated = await projectRepository.ChangeVisibility(project, newVisibility);
            return updated.ToProjectResponse(callerId);
        }
    }
}
