using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.Enums;
using FlowForge.Infrastructure.DatabaseContext;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace FlowForge.Infrastructure.Repositories;

public class TaskRepository(ApplicationDbContext context) : ITaskRepository
{
    private readonly ApplicationDbContext _context = context;
    public async Task<ProjectTask> CreateTask(ProjectTask task)
    {
        await _context.Tasks.AddAsync(task);
        await _context.SaveChangesAsync();
        return task;
    }

    public async Task<IEnumerable<ProjectTask>> GetCompletedTasks()
    {
        return await _context.Tasks.Where(temp => temp.Status == ProjectTaskStatus.Completed).ToListAsync();
    }
    public async Task<ProjectTask?> GetTaskById(Guid? groupId, Guid? taskId, bool track)
    {
        var task = _context.Tasks
            .Include(temp => temp.Assignee)
                .ThenInclude(a => a!.Member)
            .Where(task => task.ProjectId == groupId && task.TaskId == taskId);
            
        return track ? await task.FirstOrDefaultAsync() : await task.AsNoTracking().FirstOrDefaultAsync();
    }

    public async Task<List<ProjectTask>> GetTasksForSection(Guid sectionId, int skip, int take)
    {
        return await _context.Tasks
            .Where(t => t.SectionId == sectionId)
            .OrderBy(t => t.Order)
            .Skip(skip)
            .Take(take)
            .Include(t => t.Assignee)
                .ThenInclude(a => a!.Member)
            .ToListAsync();
    }

    public async Task<List<ProjectSection>> GetTasks(Guid userId, Guid ProjectId)
    {
        return await _context.Sections
            .Where(section => section.ProjectId == ProjectId)
            .Include(section => section.Tasks.OrderBy(t => t.Order).Take(10))
                .ThenInclude(task => task.Assignee)
                    .ThenInclude(a => a!.Member)
            .ToListAsync();
    }

    public async Task<bool> DeleteTask(ProjectTask task)
    {
        _context.RemoveRange(_context.Tasks.Where(temp => temp.TaskId == task.TaskId));
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<bool> UpdateTaskStatus(Guid projectId, Guid taskId, ProjectTaskStatus status)
    {
        var task = await _context.Tasks.FirstOrDefaultAsync(temp => temp.ProjectId == projectId && temp.TaskId == taskId);
        if (task is null)
        {
            return false;
        }
        task.Status = status;
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<decimal?> GetMaxTaskOrderInSectionAsync(Guid projectId, Guid sectionId)
    {
        return await _context.Tasks
            .Where(t => t.ProjectId == projectId && t.SectionId == sectionId)
            .MaxAsync(t => t.Order);
    }

    public async Task<List<ProjectTask>> GetSectionTasksOrderedAsync(Guid projectId, Guid sectionId)
    {
        return await _context.Tasks
            .Where(t => t.ProjectId == projectId && t.SectionId == sectionId)
            .OrderBy(t => t.Order == null)
            .ThenBy(t => t.Order)
            .ThenBy(t => t.CreatedAt)
            .ThenBy(t => t.TaskId)
            .ToListAsync();
    }

    public async Task<ProjectTask?> UpdateTask(ProjectTask task)
    {
        var taskToUpdate = await _context.Tasks.FirstOrDefaultAsync(temp => temp.TaskId == task.TaskId && temp.ProjectId == task.ProjectId);
        if (taskToUpdate is null)
        {
            return null;
        }
        taskToUpdate.Title = task.Title;
        taskToUpdate.Description = task.Description;
        taskToUpdate.Status = task.Status;
        await _context.SaveChangesAsync();
        return taskToUpdate;
    }

    public async Task<bool> UpdateTaskSchedule(ProjectTask task)
    {
        var taskToUpdate = await _context.Tasks.FirstOrDefaultAsync(temp => temp.TaskId == task.TaskId && temp.ProjectId == task.ProjectId);
        if (taskToUpdate is null)
        {
            return false;
        }
        taskToUpdate.ScheduleDateTime = task.ScheduleDateTime;
        taskToUpdate.IsRecurring = task.IsRecurring;
        taskToUpdate.RecurringInterval = task.RecurringInterval;
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<bool> MoveTask(ProjectTask task, Guid NewSectionId)
    {
        task.SectionId = NewSectionId;
        int num = await _context.SaveChangesAsync();
        return num > 0;
    }

    public async Task<ProjectTask> AssignTask(ProjectTask task, Guid? MemberId)
    {
        task.AssigneeId = MemberId;
        await _context.SaveChangesAsync();
        return task;
    }

    public void UpdateTaskOrder(ProjectTask task)
    {
        _context.Entry(task).State = EntityState.Modified;
    }

    public Task SaveChangesAsync()
    {
        return _context.SaveChangesAsync();
    }

    public Task<IDbContextTransaction> BeginTransactionAsync()
    {
        return _context.Database.BeginTransactionAsync();
    }
}