using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Infrastructure.DatabaseContext;
using FlowForge.Core.Enums;

namespace FlowForge.Infrastructure.Repositories;
public class ProjectRepository(ApplicationDbContext context) : IProjectRepository
{
    public async Task<Project> CreateProject(Project project)
    {
        await context.AddAsync(project);
        await context.SaveChangesAsync();
        return project;
    }

    public async Task<Project?> GetProjectById(Guid? projectId)
    {
        Project? project = await context.Projects
            .Include(g => g.ProjectMembers)
                .ThenInclude(pm => pm.Member)
            .FirstOrDefaultAsync(g => g.ProjectId == projectId);
        return project;
    }

    public async Task<List<Project>> GetProjects(Guid userId)
    {
        return await context.Projects
            .Include(g => g.ProjectMembers)
            .Where(g => g.ProjectMembers.Any(g => g.MemberId == userId && (g.MembershipStatus == MembershipStatus.ACCEPTED || g.MemberRole == ProjectRole.Creator)))
            .OrderBy(g => g.CreatedAt)
            .ToListAsync();
    }

    public async Task<Project?> UpdateProject(Guid? projectId, Project project)
    {
        var projectToUpdate = await context.Projects.FirstOrDefaultAsync(g => g.ProjectId == projectId);
        if (projectToUpdate == null)
            return null;

        projectToUpdate.ProjectTitle = project.ProjectTitle;
        projectToUpdate.SelectedColor = project.SelectedColor;
        await context.SaveChangesAsync();
        return projectToUpdate;
    }

    public async Task<bool> DeleteProject(Project project)
    {
        await using var transaction = await context.Database.BeginTransactionAsync();

        var allTasks = await context.Tasks
            .Where(t => t.ProjectId == project.ProjectId)
            .ToListAsync();
        context.Tasks.RemoveRange(allTasks);

        var notifications = await context.Notifications
            .Where(n => n.ProjectId == project.ProjectId)
            .ToListAsync();
        context.Notifications.RemoveRange(notifications);

        var members = await context.ProjectMembers
            .Where(pm => pm.ProjectId == project.ProjectId)
            .ToListAsync();
        context.ProjectMembers.RemoveRange(members);

        var sections = await context.Sections
            .Where(s => s.ProjectId == project.ProjectId)
            .ToListAsync();
        context.Sections.RemoveRange(sections);

        context.Projects.Remove(project);

        await context.SaveChangesAsync();
        await transaction.CommitAsync();
        return true;
    }

    public async Task<IEnumerable<ProjectMember>> GetProjectMembers(Guid? ProjectId)
    {
        return await context.ProjectMembers
            .Where(gu => gu.ProjectId == ProjectId)
            .Include(gu => gu.Member)
            .Include(gu => gu.Project)
            .ToListAsync();
    }

    public async Task<IEnumerable<ProjectMember>> GetAcceptedProjectMembers(Guid? ProjectId)
    {
        return await context.ProjectMembers
            .Where(gu => gu.ProjectId == ProjectId && gu.MembershipStatus == MembershipStatus.ACCEPTED)
            .Include(gu => gu.Member)
            .Include(gu => gu.Project)
            .ToListAsync();
    }

    public async Task<ProjectMember?> GetProjectMemberById(Guid? ProjectId, Guid? MemberId)
    {
        return await context.ProjectMembers
            .Where(gu => gu.ProjectId == ProjectId && gu.MemberId == MemberId)
            .Include(gu => gu.Member)
            .Include(gu => gu.Project)
            .FirstOrDefaultAsync();
    }
    public async Task<bool> AddProjectMember(ProjectMember projectMember)
    {
        ArgumentNullException.ThrowIfNull(projectMember);
        var project = await context.Projects.FirstOrDefaultAsync(p => p.ProjectId == projectMember.ProjectId);
        if (project == null)
        {
            return false;
        }
        project.ProjectMembers.Add(projectMember);
        await context.SaveChangesAsync();
        return true;
    }

    public async Task<bool> SendNotification(Notification notification)
    {
        ArgumentNullException.ThrowIfNull(notification);
        context.Notifications.Add(notification);
        await context.SaveChangesAsync();
        return true;
    }

    public async Task<List<Notification>> GetNotifications(Guid userId)
    {
        return await context.Notifications
            .Where(n => n.ReceiverId == userId)
            .OrderByDescending(n => n.CreatedAt)
            .ToListAsync();
    }

    public async Task<Project> ChangeVisibility(Project project, ProjectVisibility visibility)
    {
        context.Entry(project).Property(p => p.ProjectVisibility).CurrentValue = visibility;
        await context.SaveChangesAsync();
        return project;
    }
}