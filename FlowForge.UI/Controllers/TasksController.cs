using FlowForge.Core.Domain.IdentityEntities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.Exceptions;
using FlowForge.Core.ServiceContracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace FlowForge.UI.Controllers;

[Controller]
[Route("[controller]")]
[Authorize]
public class TasksController(
    IProjectService projectService,
    ITaskService taskService,
    ITaskRepository taskRepository,
    IReorderTaskService reorderTaskService,
    INotificationService notificationService,
    ILogger<TasksController> logger,
    UserManager<ApplicationUser> userManager) : Controller
{
    [HttpGet("Tasks")]
    public async Task<IActionResult> Tasks(Guid projectId)
    {
        if (projectId == Guid.Empty)
        {
            return BadRequest();
        }

        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized("User not found");
        }

        try
        {
            var board = await taskService.GetProjectBoardAsync(user.Id, projectId);
            return View(board);
        }
        catch (PublicProjectJoinAllowedException)
        {
            return View("~/Views/Projects/JoinProject.cshtml", projectId);
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error fetching board for project {ProjectId}", projectId);
            return StatusCode(500, "Internal server error");
        }
    }

    [HttpGet("Board")]
    public async Task<IActionResult> Board(Guid projectId)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }

        var board = await taskService.GetProjectBoardAsync(user.Id, projectId);
        return Json(board);
    }

    [HttpPost("Create")]
    public async Task<IActionResult> AddTask([FromBody] TaskAddRequest taskAddRequest)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (taskAddRequest == null || !ModelState.IsValid || string.IsNullOrWhiteSpace(taskAddRequest.Title))
        {
            return BadRequest(new { error = "Invalid task request" });
        }

        var created = await taskService.AddTask(user.Id, taskAddRequest);
        await notificationService.NotifyBoardChanged(taskAddRequest.ProjectId);

        return Ok(new BoardTaskDto
        {
            TaskId = created.TaskId,
            SectionId = created.SectionId,
            Title = created.Title ?? string.Empty,
            Description = created.Description,
            Status = created.Status.ToString(),
            Order = created.Order,
            AssigneeId = created.Assignee?.MemberId,
            AssigneeName = created.Assignee?.Member?.PersonName,
            ScheduleDateTime = created.ScheduleDateTime.HasValue ? DateTime.SpecifyKind(created.ScheduleDateTime.Value, DateTimeKind.Utc) : null,
            IsRecurring = created.IsRecurring,
            RecurringInterval = created.RecurringInterval,
            CreatedById = created.CreatedById,
            CreatedAt = DateTime.UtcNow
        });
    }

    [HttpPost("Update")]
    public async Task<IActionResult> UpdateTask([FromBody] TaskUpdateRequest taskUpdateRequest)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (taskUpdateRequest == null || !ModelState.IsValid || string.IsNullOrWhiteSpace(taskUpdateRequest.Title))
        {
            return BadRequest(new { error = "Invalid update request" });
        }

        taskUpdateRequest.MemberId = user.Id;
        var updated = await taskService.UpdateTask(taskUpdateRequest);
        if (updated == null)
        {
            return NotFound(new { error = "Task not found" });
        }

        await notificationService.NotifyBoardChanged(taskUpdateRequest.ProjectId);
        return Ok(new
        {
            taskId = updated.TaskId,
            title = updated.Title ?? string.Empty,
            description = updated.Description,
            status = updated.Status.ToString()
        });
    }

    [HttpPost("Delete")]
    public async Task<IActionResult> DeleteTask([FromBody] DeleteTaskJsonRequest request)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (request == null || request.TaskId == Guid.Empty || request.ProjectId == Guid.Empty)
        {
            return BadRequest(new { error = "Invalid delete request" });
        }

        var deleted = await taskService.DeleteTask(user.Id, request.ProjectId, request.TaskId);
        if (!deleted)
        {
            return NotFound(new { error = "Task not found" });
        }

        await notificationService.NotifyBoardChanged(request.ProjectId);
        return Ok(new { success = true });
    }

    [HttpPost("Schedule")]
    public async Task<IActionResult> ScheduleTask([FromBody] ScheduleTaskJsonRequest request)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (request == null || request.TaskId == Guid.Empty || request.ProjectId == Guid.Empty)
        {
            return BadRequest(new { error = "Invalid schedule request" });
        }
        if (request.ScheduleDateTime == default)
        {
            return BadRequest(new { error = "Invalid schedule date/time." });
        }

        var updated = await taskService.ScheduleTaskJsonAsync(user.Id, request);
        await notificationService.NotifyBoardChanged(request.ProjectId);
        return Ok(new
        {
            success = true,
            taskId = updated.TaskId,
            scheduleDateTime = updated.ScheduleDateTime.HasValue
                ? DateTime.SpecifyKind(updated.ScheduleDateTime.Value, DateTimeKind.Utc).ToString("O")
                : null,
            isRecurring = updated.IsRecurring,
            recurringInterval = updated.RecurringInterval
        });
    }

    [HttpPost("Unschedule")]
    public async Task<IActionResult> UnScheduleTask([FromBody] DeleteTaskJsonRequest request)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (request == null || request.TaskId == Guid.Empty || request.ProjectId == Guid.Empty)
        {
            return BadRequest(new { error = "Invalid unschedule request" });
        }

        var ok = await taskService.UnScheduleTask(request.TaskId, request.ProjectId, user.Id);
        if (!ok)
        {
            return NotFound(new { error = "Task not found" });
        }

        await notificationService.NotifyBoardChanged(request.ProjectId);
        return Ok(new { success = true });
    }

    [HttpPost("taskState")]
    public async Task<IActionResult> UpdateTaskStatus([FromBody] TaskUpdateStatus taskUpdateStatus)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (taskUpdateStatus == null)
        {
            return BadRequest(new { error = "Invalid request" });
        }

        var updated = await taskService.UpdateTaskStatus(taskUpdateStatus, user.Id);
        if (!updated)
        {
            return BadRequest(new { error = "Task not found or invalid status" });
        }

        await notificationService.NotifyBoardChanged(taskUpdateStatus.ProjectId);
        return Ok(new { success = true, taskId = taskUpdateStatus.TaskId, status = taskUpdateStatus.Status });
    }

    [HttpPost("MoveTask")]
    public async Task<IActionResult> MoveTask([FromBody] MoveTaskRequest request)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (request == null)
        {
            return BadRequest(new { error = "Invalid request" });
        }

        await taskService.MoveTask(user.Id, request);
        await notificationService.NotifyBoardChanged(request.ProjectId);
        return Ok(new { success = true });
    }

    [HttpPost("Assign")]
    public async Task<IActionResult> AssignTask([FromBody] AssignTaskRequest assignRequest)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (assignRequest == null || !ModelState.IsValid)
        {
            return BadRequest(new { error = "Invalid assignment request" });
        }

        assignRequest.UserId = user.Id;
        var updated = await taskService.AssignTask(assignRequest);
        string? assigneeName = null;
        if (assignRequest.MemberId.HasValue && assignRequest.MemberId != Guid.Empty)
        {
            var member = await projectService.GetProjectMember(assignRequest.ProjectId, assignRequest.MemberId.Value);
            assigneeName = member?.Member?.PersonName;
        }

        await notificationService.NotifyBoardChanged(assignRequest.ProjectId);
        return Ok(new
        {
            success = true,
            taskId = updated.TaskId,
            assigneeId = assignRequest.MemberId,
            assigneeName
        });
    }

    [HttpPost("ReorderTasks")]
    public async Task<IActionResult> ReorderTasks([FromBody] ReorderRequest reorderRequest)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (reorderRequest == null || !ModelState.IsValid)
        {
            return BadRequest(new { error = "Invalid reorder request" });
        }

        await reorderTaskService.ReorderTask(reorderRequest, user.Id);
        var sectionTasks = await taskRepository.GetSectionTasksOrderedAsync(reorderRequest.ProjectId, reorderRequest.SectionId);
        await notificationService.NotifyBoardChanged(reorderRequest.ProjectId);

        return Ok(new
        {
            success = true,
            sectionTasks = sectionTasks.Select(t => new
            {
                taskId = t.TaskId,
                sectionId = t.SectionId,
                order = t.Order
            })
        });
    }
}
