using FlowForge.Core.Enums;
using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.Exceptions;
using FlowForge.Core.ServiceContracts;
namespace FlowForge.Core.Services;

public class TaskService(ITaskRepository taskRepository, IProjectService projectService, INotificationService notificationService, ISectionRepository sectionRepository) : ITaskService
{
    private static readonly int[] AllowedIntervals = [1, 7, 14, 30];

    public async Task<TaskBoardViewModel> GetProjectBoardAsync(Guid userId, Guid projectId)
    {
        if (projectId == Guid.Empty || userId == Guid.Empty)
        {
            throw new ArgumentException("ProjectId or userId cannot be empty.");
        }

        var project = await projectService.GetProjectById(userId, projectId);
        var accepted = ProjectAccessGuard.GetAcceptedMember(project.ProjectMembers, userId);
        if (accepted == null)
        {
            if (project.ProjectVisibility == ProjectVisibility.Public)
            {
                throw new PublicProjectJoinAllowedException();
            }
            throw new UnauthorizedAccessException("You do not have access to this project.");
        }

        var board = await taskRepository.GetProjectBoardAsync(projectId)
            ?? throw new KeyNotFoundException("Project not found.");

        board.CurrentUserId = userId;
        board.CurrentUserRole = accepted.MemberRole.ToString();
        board.CanManage = accepted.MemberRole == ProjectRole.Creator || accepted.MemberRole == ProjectRole.Moderator;
        return board;
    }

    public async Task<TaskResponse> AddTask(Guid userId, TaskAddRequest? task)
    {
        ArgumentNullException.ThrowIfNull(task);

        var project = await projectService.GetProjectById(userId, task.ProjectId);
        if (project == null)
        {
            throw new ArgumentException("invalid projectId");
        }
        ProjectAccessGuard.RequireManager(project, userId);

        var section = await sectionRepository.GetProjectSectionById(task.SectionId);
        if (section == null || section.ProjectId != task.ProjectId)
        {
            throw new ArgumentException("Section does not belong to the specified project.");
        }

        var ProjectTask = task.ToTask();
        ProjectTask.CreatedById = userId;
        ProjectTask.TaskId = Guid.NewGuid();
        var maxOrder = await taskRepository.GetMaxTaskOrderInSectionAsync(task.ProjectId, task.SectionId);
        ProjectTask.Order = (maxOrder ?? 0m) + 1024m;

        await taskRepository.CreateTask(ProjectTask);
        var taskResponse = ProjectTask.ToTaskResponse();
        return taskResponse;
    }

    public async Task<IEnumerable<SectionWithTasksResponse>?> GetAllProjectTasks(Guid userId, Guid projectId)
    {
        if (projectId == Guid.Empty)
        {
            return null;
        }
        var project = await projectService.GetProjectById(userId, projectId);
        var projectUsers = project.ProjectMembers ?? throw new Exception("Error occures");

        var isMember = projectUsers.Any(u =>
        u.MemberId == userId &&
        (u.MembershipStatus == MembershipStatus.ACCEPTED || u.MemberRole == ProjectRole.Creator));
        if (!isMember)
        {
            var projectVisibility = (await projectService.GetProjectById(userId, projectId)).ProjectVisibility;
            if (projectVisibility == ProjectVisibility.Public)
            {
                throw new UnauthorizedAccessException("Join_Allowed");
            }
            throw new UnauthorizedAccessException("You Can't join private projects without invitation");
        }
        var Tasks = await taskRepository.GetTasks(userId, projectId);
        if (Tasks == null)
        {
            return null;
        }
        return [.. Tasks.Select(s => s.ToSectionWithTasksResponse())];
    }

    public async Task<TaskResponse?> GetTaskById(Guid? projectId, Guid? taskId, bool track = true)
    {
        if (projectId is null || taskId is null)
        {
            return null;
        }
        var task = await taskRepository.GetTaskById(projectId, taskId, track);
        if (task == null)
            return null;

        return task?.ToTaskResponse();
    }

    public async Task<TaskResponse?> UpdateTask(TaskUpdateRequest? task)
    {
        if (task is null)
        {
            return null;
        }
        var project = await projectService.GetProjectById(task.MemberId, task.ProjectId);
        ProjectAccessGuard.RequireManager(project, task.MemberId);

        var toDoItem = await taskRepository.GetTaskById(task.ProjectId, task.TaskId);
        if (toDoItem is null)
        {
            return null;
        }
        var updatedTask = task.ToTask();

        var saved = await taskRepository.UpdateTask(updatedTask);
        return saved?.ToTaskResponse();
    }

    public async Task<TaskResponse> ScheduleTaskJsonAsync(Guid userId, ScheduleTaskJsonRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var project = await projectService.GetProjectById(userId, request.ProjectId);
        ProjectAccessGuard.RequireManager(project, userId);

        if (request.IsRecurring && !AllowedIntervals.Contains(request.RecurringInterval))
        {
            throw new ArgumentException("RecurringInterval must be 1, 7, 14, or 30 days.");
        }

        var task = await taskRepository.GetTaskById(request.ProjectId, request.TaskId)
            ?? throw new KeyNotFoundException("Task not found.");

        task.ScheduleDateTime = request.ScheduleDateTime.UtcDateTime;
        task.LastRemindedScheduleAt = null;
        task.IsRecurring = request.IsRecurring;
        task.RecurringInterval = request.IsRecurring ? request.RecurringInterval : 0;

        await taskRepository.UpdateTaskSchedule(task);
        return task.ToTaskResponse();
    }

    public async Task<bool> DeleteTask(Guid userId, Guid projectId, Guid taskId)
    {
        var project = await projectService.GetProjectById(userId, projectId);
        if (project is null)
        {
            return false;
        }
        ProjectAccessGuard.RequireManager(project, userId);

        var task = await GetTaskById(projectId, taskId);
        if (task is null)
        {
            return false;
        }

        await taskRepository.DeleteTask(task.ToTask());
        return true;
    }

    public async Task<bool> UpdateTaskStatus(TaskUpdateStatus taskUpdateStatus, Guid userId)
    {
        if (taskUpdateStatus == null || !Enum.TryParse<ProjectTaskStatus>(taskUpdateStatus.Status, true, out var statusEnum))
        {
            return false;
        }

        var project = await projectService.GetProjectById(userId, taskUpdateStatus.ProjectId);
        var caller = ProjectAccessGuard.RequireAcceptedMember(project, userId);

        var task = await taskRepository.GetTaskById(taskUpdateStatus.ProjectId, taskUpdateStatus.TaskId);
        if (task is null)
        {
            return false;
        }

        if (caller.MemberRole == ProjectRole.Member && task.AssigneeId != userId)
        {
            throw new UnauthorizedAccessException("Members can only update the status of tasks assigned to them.");
        }

        bool wasCompleted = task.Status == ProjectTaskStatus.Completed;
        var updated = await taskRepository.UpdateTaskStatus(taskUpdateStatus.ProjectId, taskUpdateStatus.TaskId, statusEnum);
        if (!updated)
        {
            return false;
        }

        if (caller.MemberRole == ProjectRole.Member &&
            !wasCompleted &&
            statusEnum == ProjectTaskStatus.Completed &&
            userId != project.CreatedById)
        {
            var memberName = caller.Member?.PersonName ?? "A member";
            await notificationService.SendNotification(new Notification
            {
                NotificationId = Guid.NewGuid(),
                SenderId = userId,
                ReceiverId = project.CreatedById,
                ProjectId = project.ProjectId,
                Message = $"{memberName} completed task '{task.Title}' in {project.ProjectTitle}.",
                NotificationType = NotificationType.INFO
            });
        }

        return true;
    }

    public async Task<bool> ScheduleTask(ScheduleTaskRequest request)
    {
        if (request is null || request.TaskId is null || request.ProjectId is null)
        {
            return false;
        }

        var project = await projectService.GetProjectById(request.MemberId, request.ProjectId);
        ProjectAccessGuard.RequireManager(project, request.MemberId);

        var task = await taskRepository.GetTaskById(request.ProjectId, request.TaskId);
        if (task is null)
        {
            return false;
        }

        DateTime scheduledDateTime = DateTime.SpecifyKind(request.ScheduleDate.ToDateTime(request.ScheduleTime), DateTimeKind.Utc);
        if (request.IsRecurring && !AllowedIntervals.Contains(request.RecurringInterval))
        {
            throw new ArgumentException("RecurringInterval must be 1, 7, 14, or 30 days.");
        }

        task.ScheduleDateTime = scheduledDateTime;
        task.LastRemindedScheduleAt = null;
        task.IsRecurring = request.IsRecurring;
        task.RecurringInterval = request.IsRecurring ? request.RecurringInterval : 0;

        await taskRepository.UpdateTaskSchedule(task);

        return true;
    }

    public async Task<bool> UnScheduleTask(Guid taskId, Guid projectId, Guid userId)
    {
        if (taskId == Guid.Empty || projectId == Guid.Empty || userId == Guid.Empty)
        {
            return false;
        }

        var project = await projectService.GetProjectById(userId, projectId);
        ProjectAccessGuard.RequireManager(project, userId);

        var task = await taskRepository.GetTaskById(projectId, taskId);
        if (task == null)
        {
            return false;
        }
        task.ScheduleDateTime = null;
        task.LastRemindedScheduleAt = null;
        task.IsRecurring = false;
        task.RecurringInterval = 0;
        await taskRepository.UpdateTaskSchedule(task);
        return true;
    }

    public async Task MoveTask(Guid userId, MoveTaskRequest request)
    {
        if (request is null || request.TaskId == Guid.Empty || request.ProjectId == Guid.Empty || request.NewSectionId == Guid.Empty)
        {
            throw new ArgumentException("Invalid request");
        }
        var project = await projectService.GetProjectById(userId, request.ProjectId);
        ProjectAccessGuard.RequireManager(project, userId);

        var targetSection = await sectionRepository.GetProjectSectionById(request.NewSectionId);
        if (targetSection == null || targetSection.ProjectId != request.ProjectId)
        {
            throw new ArgumentException("Target section does not belong to the specified project.");
        }

        var task = await taskRepository.GetTaskById(request.ProjectId, request.TaskId);
        if (task is null)
        {
            throw new ArgumentException("Task not found");
        }
        bool result = await taskRepository.MoveTask(task, request.NewSectionId);
        if (!result)
        {
            throw new InvalidOperationException("Failed to move task. Please check the section ID and try again.");
        }
    }

    public async Task<TaskResponse> AssignTask(AssignTaskRequest assignTask)
    {
        ArgumentNullException.ThrowIfNull(assignTask);
        var project = await projectService.GetProjectById(assignTask.UserId, assignTask.ProjectId);
        if (project == null)
        {
            throw new ArgumentException("Invalid projectId");
        }

        ProjectAccessGuard.RequireManager(project, assignTask.UserId);

        var task = await taskRepository.GetTaskById(assignTask.ProjectId, assignTask.TaskId);
        if (task == null)
        {
            throw new ArgumentException("Invalid taskId");
        }

        Guid? targetMemberId = assignTask.MemberId.HasValue && assignTask.MemberId != Guid.Empty
            ? assignTask.MemberId.Value
            : null;

        if (targetMemberId.HasValue)
        {
            var member = project.ProjectMembers.FirstOrDefault(u =>
                u.MemberId == targetMemberId.Value &&
                u.MembershipStatus == MembershipStatus.ACCEPTED);
            if (member == null)
            {
                throw new ArgumentException("Member not found in the project");
            }
        }

        var updatedTask = await taskRepository.AssignTask(task, targetMemberId);
        if (updatedTask == null)
        {
            throw new InvalidOperationException("can't assign this task");
        }

        if (targetMemberId.HasValue && targetMemberId.Value != assignTask.UserId)
        {
            await notificationService.SendNotification(new Notification()
            {
                NotificationType = NotificationType.INFO,
                Message = $"Task: {task.Title} in project: {project.ProjectTitle} assigned for you",
                ReceiverId = targetMemberId.Value,
                SenderId = assignTask.UserId,
                ProjectId = assignTask.ProjectId,
            });
        }
        return updatedTask.ToTaskResponse();
    }

    //public async Task<bool> ReorderTask(ReorderRequest reorderRequest, Guid userId)
    //{
    //    ArgumentNullException.ThrowIfNull(reorderRequest);
    //    if (reorderRequest.ProjectId == Guid.Empty || reorderRequest.SectionId == Guid.Empty)
    //    {
    //        throw new ArgumentException("Invalid project or section ID");
    //    }

    //    //var tasks = (await _taskRepository.GetTasks(userId, reorderRequest.ProjectId))
    //    //            .SelectMany(section => section.Tasks)
    //    //            .Where(t => t.SectionId == reorderRequest.SectionId);

    //    //for (int i = 0; i < reorderRequest.TaskIds.Count; i++)
    //    //{
    //    //    var TaskId = reorderRequest.TaskIds[i];
    //    //    var task = tasks.FirstOrDefault(t => t.TaskId == TaskId);
    //    //    if (task is not null)
    //    //    {
    //    //        task.Order = i;
    //    //        _taskRepository.UpdateTaskOrder(task);
    //    //    }
    //    //    else
    //    //    {
    //    //        throw new ArgumentException($"Task with ID {TaskId} not found in the specified section.");
    //    //    }
    //    //}

    //    var task = await taskRepository.GetTaskById(reorderRequest.ProjectId, reorderRequest.TaskId) ?? throw new ArgumentException("Task not found");
    //    var nextTask = await taskRepository.GetTaskById(reorderRequest.ProjectId, reorderRequest.NextTaskId);
    //    var prevTask = await taskRepository.GetTaskById(reorderRequest.ProjectId, reorderRequest.PrevTaskId);

    //    decimal newOrder;

    //    if (prevTask != null && nextTask != null)
    //    {
    //        var left = prevTask.Order.GetValueOrDefault();
    //        var right = nextTask.Order.GetValueOrDefault();
    //        newOrder = (left + right) / 2m;
    //    }
    //    else if (prevTask != null)
    //    {
    //        var left = prevTask.Order.GetValueOrDefault();
    //        newOrder = left + 10;
    //    }
    //    else if (nextTask != null)
    //    {
    //        var right = nextTask.Order.GetValueOrDefault();
    //        newOrder = right - 10;
    //    }
    //    else
    //    {
    //        newOrder = 10;
    //    }

    //    task.Order = newOrder;
    //    task.SectionId = reorderRequest.SectionId;
    //    taskRepository.UpdateTaskOrder(task);

    //    await taskRepository.SaveChangesAsync();
    //    return true;
    //}
    public async Task<IEnumerable<TaskResponse>> GetTasksForSection(Guid userId, Guid projectId, Guid sectionId, int page, int pageSize)
    {
        var project = await projectService.GetProjectById(userId, projectId);
        if (project == null)
        {
            throw new ArgumentException("Invalid projectId");
        }

        var projectUsers = project.ProjectMembers;
        var isMember = projectUsers.Any(u =>
            u.MemberId == userId &&
            (u.MembershipStatus == MembershipStatus.ACCEPTED || u.MemberRole == ProjectRole.Creator));

        if (!isMember)
        {
            var projectVisibility = project.ProjectVisibility;
            if (projectVisibility != ProjectVisibility.Public)
            {
                throw new UnauthorizedAccessException("You Can't view private projects without invitation");
            }
        }

        var section = await sectionRepository.GetProjectSectionById(sectionId);
        if (section == null || section.ProjectId != projectId)
        {
            throw new ArgumentException("Section does not belong to the specified project.");
        }

        var skip = (page - 1) * pageSize;
        var tasks = await taskRepository.GetTasksForSection(sectionId, skip, pageSize);
        return tasks.Select(t => t.ToTaskResponse());
    }
}