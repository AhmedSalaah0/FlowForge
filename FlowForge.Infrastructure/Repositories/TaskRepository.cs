using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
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

    public async Task<TaskBoardViewModel?> GetProjectBoardAsync(Guid projectId)
    {
        var project = await _context.Projects
            .AsNoTracking()
            .Where(p => p.ProjectId == projectId)
            .Select(p => new
            {
                p.ProjectId,
                p.ProjectTitle,
                p.SelectedColor,
                p.ProjectVisibility,
                Members = p.ProjectMembers
                    .Where(pm => pm.MembershipStatus == MembershipStatus.ACCEPTED || pm.MemberRole == ProjectRole.Creator)
                    .Select(pm => new BoardMemberDto
                    {
                        MemberId = pm.MemberId ?? Guid.Empty,
                        PersonName = pm.Member != null ? (pm.Member.PersonName ?? pm.Member.Email ?? "Member") : "Member",
                        Role = pm.MemberRole.ToString()
                    })
                    .ToList()
            })
            .FirstOrDefaultAsync();

        if (project == null)
        {
            return null;
        }

        var sections = await _context.Sections
            .AsNoTracking()
            .Where(s => s.ProjectId == projectId)
            .OrderBy(s => s.SectionName)
            .ThenBy(s => s.SectionId)
            .Select(s => new BoardSectionDto
            {
                SectionId = s.SectionId,
                SectionName = s.SectionName ?? "Untitled"
            })
            .ToListAsync();

        var memberNames = project.Members
            .Where(m => m.MemberId != Guid.Empty)
            .ToDictionary(m => m.MemberId, m => m.PersonName);

        var tasks = await _context.Tasks
            .AsNoTracking()
            .Where(t => t.ProjectId == projectId)
            .OrderBy(t => t.Order == null)
            .ThenBy(t => t.Order)
            .ThenBy(t => t.CreatedAt)
            .ThenBy(t => t.TaskId)
            .Select(t => new BoardTaskDto
            {
                TaskId = t.TaskId,
                SectionId = t.SectionId,
                Title = t.Title ?? string.Empty,
                Description = t.Description,
                Status = t.Status.ToString(),
                Order = t.Order,
                AssigneeId = t.AssigneeId,
                AssigneeName = t.AssigneeId.HasValue && memberNames.ContainsKey(t.AssigneeId.Value)
                    ? memberNames[t.AssigneeId.Value]
                    : null,
                ScheduleDateTime = t.ScheduleDateTime.HasValue
                    ? DateTime.SpecifyKind(t.ScheduleDateTime.Value, DateTimeKind.Utc)
                    : null,
                IsRecurring = t.IsRecurring,
                RecurringInterval = t.RecurringInterval,
                CreatedById = t.CreatedById,
                CreatedAt = t.CreatedAt.HasValue
                    ? DateTime.SpecifyKind(t.CreatedAt.Value, DateTimeKind.Utc)
                    : null
            })
            .ToListAsync();

        return new TaskBoardViewModel
        {
            ProjectId = project.ProjectId,
            ProjectTitle = project.ProjectTitle ?? "Untitled Project",
            SelectedColor = project.SelectedColor ?? "#5e6ad2",
            Visibility = project.ProjectVisibility.ToString(),
            Members = project.Members,
            Sections = sections,
            Tasks = tasks
        };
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
        taskToUpdate.LastRemindedScheduleAt = task.LastRemindedScheduleAt;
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

    public async Task<AiApplyResult> ApplyAiBatchAsync(Guid projectId, Guid userId, List<AiSectionOperationDto> operations, CancellationToken ct = default)
    {
        if (operations == null || operations.Count == 0)
        {
            return new AiApplyResult();
        }

        static DateTime NormalizeToUtc(DateTime dt) =>
            dt.Kind == DateTimeKind.Local ? dt.ToUniversalTime() : DateTime.SpecifyKind(dt, DateTimeKind.Utc);

        return await _context.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            _context.ChangeTracker.Clear();
            var result = new AiApplyResult();
            await using var transaction = await _context.Database.BeginTransactionAsync(ct);

            var allowedRecurringIntervals = new HashSet<int> { 1, 7, 14, 30 };
            var validMemberIds = (await _context.ProjectMembers
                .AsNoTracking()
                .Where(pm => pm.ProjectId == projectId &&
                             pm.MemberId.HasValue &&
                             (pm.MembershipStatus == MembershipStatus.ACCEPTED || pm.MemberRole == ProjectRole.Creator))
                .Select(pm => pm.MemberId!.Value)
                .ToListAsync(ct))
                .ToHashSet();

            var createdSectionByOp = new Dictionary<AiSectionOperationDto, Guid>();
            var tempSectionMap = new Dictionary<string, Guid>(StringComparer.OrdinalIgnoreCase);
            var nextOrderBySection = new Dictionary<Guid, decimal>();

            async Task<decimal> AllocateNextOrderAsync(Guid sectionId)
            {
                if (!nextOrderBySection.TryGetValue(sectionId, out var nextOrder))
                {
                    var currentMax = await _context.Tasks
                        .Where(t => t.ProjectId == projectId && t.SectionId == sectionId)
                        .MaxAsync(t => t.Order, ct);
                    nextOrder = (currentMax ?? 0m) + 1024m;
                }
                nextOrderBySection[sectionId] = nextOrder + 1024m;
                return nextOrder;
            }

            async Task<Guid?> ResolveSectionIdAsync(AiSectionOperationDto secOp)
            {
                if (createdSectionByOp.TryGetValue(secOp, out var createdId))
                {
                    return createdId;
                }
                if (secOp.SectionId.HasValue && secOp.SectionId.Value != Guid.Empty)
                {
                    var exists = await _context.Sections.AnyAsync(s => s.SectionId == secOp.SectionId.Value && s.ProjectId == projectId, ct);
                    if (exists) return secOp.SectionId.Value;
                }
                else if (!string.IsNullOrWhiteSpace(secOp.ClientTempId) && tempSectionMap.TryGetValue(secOp.ClientTempId, out var mappedId))
                {
                    return mappedId;
                }
                return null;
            }

            // 1. Create sections
            foreach (var secOp in operations.Where(o => o.ApplySectionAction && o.SectionAction == AiAction.CREATE))
            {
                var newSection = new ProjectSection
                {
                    SectionId = Guid.NewGuid(),
                    ProjectId = projectId,
                    SectionName = (secOp.SectionName ?? string.Empty).Trim(),
                    CreatedById = userId
                };
                await _context.Sections.AddAsync(newSection, ct);
                createdSectionByOp[secOp] = newSection.SectionId;
                if (!string.IsNullOrWhiteSpace(secOp.ClientTempId))
                {
                    tempSectionMap[secOp.ClientTempId] = newSection.SectionId;
                }
                nextOrderBySection[newSection.SectionId] = 1024m;
                result.SectionsCreated++;
            }

            await _context.SaveChangesAsync(ct);

            // 2. Edit sections
            foreach (var secOp in operations.Where(o => o.ApplySectionAction && o.SectionAction == AiAction.EDIT && o.SectionId.HasValue))
            {
                var existingSection = await _context.Sections
                    .FirstOrDefaultAsync(s => s.SectionId == secOp.SectionId!.Value && s.ProjectId == projectId, ct);
                if (existingSection == null)
                {
                    result.SkippedWarnings.Add($"Section '{secOp.SectionName}' no longer exists and was skipped.");
                    continue;
                }

                existingSection.SectionName = (secOp.SectionName ?? string.Empty).Trim();
                result.SectionsEdited++;
            }

            await _context.SaveChangesAsync(ct);

            // 3. Create tasks
            foreach (var secOp in operations.Where(o => o.SectionAction != AiAction.DELETE))
            {
                var resolvedSectionId = await ResolveSectionIdAsync(secOp);

                foreach (var taskOp in (secOp.Tasks ?? []).Where(t => t.TaskAction == AiAction.CREATE))
                {
                    if (!resolvedSectionId.HasValue)
                    {
                        result.SkippedWarnings.Add($"Skipped creating task '{taskOp.Title}' because its target section no longer exists.");
                        continue;
                    }

                    var nextOrder = await AllocateNextOrderAsync(resolvedSectionId.Value);
                    Guid? validAssigneeId = taskOp.AssigneeId.HasValue && validMemberIds.Contains(taskOp.AssigneeId.Value)
                        ? taskOp.AssigneeId.Value
                        : null;
                    DateTime? normalizedSchedule = taskOp.ScheduleDateTime.HasValue
                        ? NormalizeToUtc(taskOp.ScheduleDateTime.Value)
                        : null;
                    bool isRecurring = normalizedSchedule.HasValue
                        && taskOp.IsRecurring
                        && allowedRecurringIntervals.Contains(taskOp.RecurringInterval);
                    int recurringInterval = isRecurring ? taskOp.RecurringInterval : 0;

                    var newTask = new ProjectTask
                    {
                        TaskId = Guid.NewGuid(),
                        ProjectId = projectId,
                        SectionId = resolvedSectionId.Value,
                        CreatedById = userId,
                        CreatedAt = DateTime.UtcNow,
                        Title = (taskOp.Title ?? string.Empty).Trim(),
                        Description = taskOp.Description?.Trim(),
                        Status = taskOp.Status,
                        AssigneeId = validAssigneeId,
                        ScheduleDateTime = normalizedSchedule,
                        LastRemindedScheduleAt = null,
                        IsRecurring = isRecurring,
                        RecurringInterval = recurringInterval,
                        Order = nextOrder
                    };

                    await _context.Tasks.AddAsync(newTask, ct);
                    result.TasksCreated++;
                }
            }

            // 4. Edit tasks (Title, Description, Status, Assignee, Schedule/Recurrence, and Section move)
            foreach (var secOp in operations)
            {
                var resolvedSectionId = secOp.SectionAction != AiAction.DELETE
                    ? await ResolveSectionIdAsync(secOp)
                    : null;

                foreach (var taskOp in (secOp.Tasks ?? []).Where(t => t.TaskAction == AiAction.EDIT && t.TaskId.HasValue))
                {
                    var existingTask = await _context.Tasks
                        .FirstOrDefaultAsync(t => t.TaskId == taskOp.TaskId!.Value && t.ProjectId == projectId, ct);
                    if (existingTask == null)
                    {
                        result.SkippedWarnings.Add($"Task '{taskOp.Title}' no longer exists and could not be updated.");
                        continue;
                    }

                    existingTask.Title = (taskOp.Title ?? string.Empty).Trim();
                    existingTask.Description = taskOp.Description?.Trim();
                    existingTask.Status = taskOp.Status;

                    if (resolvedSectionId.HasValue && existingTask.SectionId != resolvedSectionId.Value)
                    {
                        existingTask.SectionId = resolvedSectionId.Value;
                        existingTask.Order = await AllocateNextOrderAsync(resolvedSectionId.Value);
                    }

                    existingTask.AssigneeId = taskOp.AssigneeId.HasValue && validMemberIds.Contains(taskOp.AssigneeId.Value)
                        ? taskOp.AssigneeId.Value
                        : null;

                    DateTime? normalizedSchedule = taskOp.ScheduleDateTime.HasValue
                        ? NormalizeToUtc(taskOp.ScheduleDateTime.Value)
                        : null;
                    bool isRecurring = normalizedSchedule.HasValue
                        && taskOp.IsRecurring
                        && allowedRecurringIntervals.Contains(taskOp.RecurringInterval);
                    int recurringInterval = isRecurring ? taskOp.RecurringInterval : 0;

                    if (existingTask.ScheduleDateTime != normalizedSchedule)
                    {
                        existingTask.LastRemindedScheduleAt = null;
                    }
                    existingTask.ScheduleDateTime = normalizedSchedule;
                    existingTask.IsRecurring = isRecurring;
                    existingTask.RecurringInterval = recurringInterval;

                    result.TasksEdited++;
                }
            }

            // 5. Delete tasks
            foreach (var secOp in operations)
            {
                foreach (var taskOp in (secOp.Tasks ?? []).Where(t => t.TaskAction == AiAction.DELETE && t.TaskId.HasValue))
                {
                    var existingTask = await _context.Tasks
                        .FirstOrDefaultAsync(t => t.TaskId == taskOp.TaskId!.Value && t.ProjectId == projectId, ct);
                    if (existingTask == null || _context.Entry(existingTask).State == EntityState.Deleted)
                    {
                        result.SkippedWarnings.Add($"Task '{taskOp.Title}' was already deleted.");
                        continue;
                    }

                    _context.Tasks.Remove(existingTask);
                    result.TasksDeleted++;
                }
            }

            // 6. Delete sections
            foreach (var secOp in operations.Where(o => o.ApplySectionAction && o.SectionAction == AiAction.DELETE && o.SectionId.HasValue))
            {
                var existingSection = await _context.Sections
                    .Include(s => s.Tasks)
                    .FirstOrDefaultAsync(s => s.SectionId == secOp.SectionId!.Value && s.ProjectId == projectId, ct);
                if (existingSection == null || _context.Entry(existingSection).State == EntityState.Deleted)
                {
                    result.SkippedWarnings.Add($"Section '{secOp.SectionName}' was already deleted.");
                    continue;
                }

                if (existingSection.Tasks.Count > 0)
                {
                    _context.Tasks.RemoveRange(existingSection.Tasks);
                }
                _context.Sections.Remove(existingSection);
                result.SectionsDeleted++;
            }

            await _context.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return result;
        });
    }
}