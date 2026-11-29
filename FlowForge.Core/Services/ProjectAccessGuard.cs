using FlowForge.Core.Domain.Entities;
using FlowForge.Core.DTO;
using FlowForge.Core.Enums;

namespace FlowForge.Core.Services;

public static class ProjectAccessGuard
{
    public static ProjectMember? GetAcceptedMember(IEnumerable<ProjectMember>? members, Guid userId)
    {
        if (members == null || userId == Guid.Empty)
        {
            return null;
        }

        return members.FirstOrDefault(m =>
            m.MemberId == userId &&
            (m.MembershipStatus == MembershipStatus.ACCEPTED || m.MemberRole == ProjectRole.Creator));
    }

    public static ProjectMember RequireAcceptedMember(ProjectResponse? project, Guid userId)
    {
        if (project == null)
        {
            throw new KeyNotFoundException("Project not found.");
        }

        return GetAcceptedMember(project.ProjectMembers, userId)
            ?? throw new UnauthorizedAccessException("You are not an accepted member of this project.");
    }

    public static ProjectMember RequireManager(ProjectResponse? project, Guid userId)
    {
        var member = RequireAcceptedMember(project, userId);
        if (member.MemberRole != ProjectRole.Creator && member.MemberRole != ProjectRole.Moderator)
        {
            throw new UnauthorizedAccessException("Only a project creator or moderator can perform this action.");
        }

        return member;
    }

    public static ProjectMember RequireCreator(ProjectResponse? project, Guid userId)
    {
        var member = RequireAcceptedMember(project, userId);
        if (member.MemberRole != ProjectRole.Creator && project?.CreatedById != userId)
        {
            throw new UnauthorizedAccessException("Only the project creator can perform this action.");
        }

        return member;
    }
}
