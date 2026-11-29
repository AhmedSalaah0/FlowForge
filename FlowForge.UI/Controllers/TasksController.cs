using FlowForge.Core.Domain.IdentityEntities;
using FlowForge.Core.DTO;
using FlowForge.Core.Enums;
using FlowForge.Core.ServiceContracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace FlowForge.UI.Controllers
{
    [Controller]
    [Route("[controller]")]
    [Authorize]
    public class TasksController(IProjectService projectService, ITaskService taskService, IProjectMemberService projectMemberService, IReorderTaskService reorderTaskService, ILogger<TasksController> logger, UserManager<ApplicationUser> userManager) : Controller
    {

        [HttpGet("Tasks")]
        public async Task<IActionResult> Tasks(Guid projectId)
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return BadRequest("User not found");
            }

            try
            {
                ViewBag.ProjectId = projectId;
                var tasks = await taskService.GetAllProjectTasks(user.Id, projectId);
                if (tasks == null)
                {
                    return BadRequest("Error");
                }

                var project = await projectService.GetProjectById(user.Id, projectId);
                var members = project.ProjectMembers
                    .Where(pm => pm.MembershipStatus == MembershipStatus.ACCEPTED)
                    .ToList();
                ViewBag.Visibility = project.ProjectVisibility;
                ViewBag.members = members;
                return View(tasks);
            }
            catch (UnauthorizedAccessException ex) when (ex.Message.Contains("Join_Allowed"))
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
                logger.LogError(ex, "Error fetching tasks for project {ProjectId}", projectId);
                return StatusCode(500, "Internal server error");
            }
        }

        [HttpGet]
        public IActionResult Task(TaskAddRequest taskAddRequest)
        {
            return View("AddTask", taskAddRequest);
        }

        [HttpPost]
        [Route("Create")]
        public async Task<IActionResult> AddTask(TaskAddRequest taskAddRequest)
        {
            if (!ModelState.IsValid)
            {
                return BadRequest();
            }
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }
            await taskService.AddTask(user.Id, taskAddRequest);
            return RedirectToAction("Tasks", new
            {
                projectId = taskAddRequest.ProjectId
            });
        }

        [HttpGet]
        [Route("ScheduleTask")]
        public async Task<IActionResult> ScheduleTask(Guid taskId, Guid projectId)
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }
            var project = await projectService.GetProjectById(user.Id, projectId);
            FlowForge.Core.Services.ProjectAccessGuard.RequireManager(project, user.Id);

            var task = await taskService.GetTaskById(projectId, taskId);
            if (task == null)
            {
                ModelState.AddModelError("", "Task not found");
            }

            var scheduleRequest = new ScheduleTaskRequest
            {
                TaskId = taskId,
                ProjectId = projectId,
                ScheduleDate = DateOnly.FromDateTime(DateTime.Today),
                ScheduleTime = TimeOnly.FromDateTime(DateTime.Now.AddHours(1))
            };

            return View(scheduleRequest);
        }

        [HttpPost]
        [Route("ScheduleTask")]
        public async Task<IActionResult> ScheduleTask(ScheduleTaskRequest request)
        {
            if (!ModelState.IsValid)
            {
                ViewBag.Errors = ModelState.Values.SelectMany(v => v.Errors).Select(e => e.ErrorMessage).ToList();
                return View(request);
            }
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                ModelState.AddModelError("", "User not found");
                return View(request);
            }
            request.MemberId = user.Id;

            bool scheduled = await taskService.ScheduleTask(request);

            if (!scheduled)
            {
                ModelState.AddModelError("", "Failed to schedule the task. Please try again.");
                return View(request);
            }

            TempData["SuccessMessage"] = "Task scheduled successfully!";

            return RedirectToAction("Tasks", new { projectId = request.ProjectId });
        }

        [HttpPost]
        [Route("UnScheduleTask")]
        public async Task<IActionResult> UnScheduleTask(Guid taskId, Guid projectId)
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }
            bool unscheduled = await taskService.UnScheduleTask(taskId, projectId, user.Id);

            if (!unscheduled)
            {
                TempData["ErrorMessage"] = "Failed to unschedule the task. Please try again.";
                return RedirectToAction("Tasks", new { projectId });
            }

            TempData["SuccessMessage"] = "Task unscheduled successfully!";

            return RedirectToAction("Tasks", new { projectId });
        }

        [HttpPost]
        [Route("delete")]
        public async Task<IActionResult> DeleteTask(Guid projectId, Guid taskId)
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }

            bool DeleteSuccess = await taskService.DeleteTask(user.Id, projectId, taskId);
            if (!DeleteSuccess)
            {
                TempData["ErrorMessage"] = "Task not found or could not be deleted.";
                return RedirectToAction("Tasks", new { projectId });
            }

            return RedirectToAction("Tasks", new
            {
                projectId
            });
        }

        [HttpGet]
        [Route("EditTask")]
        public async Task<IActionResult> EditTask(Guid projectId, Guid taskId)
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return NotFound("User not found");
            }
            if (projectId == Guid.Empty || taskId == Guid.Empty)
            {
                ModelState.AddModelError("ProjectId", "Project ID cannot be empty");
                return BadRequest(ModelState);
            }

            var project = await projectService.GetProjectById(user.Id, projectId);
            if (project == null)
            {
                ModelState.AddModelError("ProjectId", "Project not found");
                return BadRequest(ModelState);
            }

            var actor = FlowForge.Core.Services.ProjectAccessGuard.GetAcceptedMember(project.ProjectMembers, user.Id);
            if (actor == null || (actor.MemberRole != ProjectRole.Creator && actor.MemberRole != ProjectRole.Moderator))
            {
                TempData["ErrorMessage"] = "You do not have permission to edit this task.";
                return RedirectToAction("Tasks", new { projectId });
            }

            var task = await taskService.GetTaskById(projectId, taskId) ?? throw new KeyNotFoundException();
            return View(task);
        }

        [HttpPost]
        [Route("EditTask")]
        public async Task<IActionResult> EditTask(TaskUpdateRequest taskUpdateRequest)
        {
            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return BadRequest("User not found");
            }
            taskUpdateRequest.MemberId = user.Id;
            await taskService.UpdateTask(taskUpdateRequest);
            return RedirectToAction("Tasks", new
            {
                taskUpdateRequest.ProjectId
            });
        }

        [HttpGet]
        [Route("tasks/completed")]
        public async Task<IActionResult> CompletedTasks()
        {
            ApplicationUser? user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }
            var tasks = await taskService.GetAllCompletedTask(user.Id);
            return View(tasks);
        }

        [HttpPost]
        [Route("taskState")]
        public async Task<IActionResult> UpdateTaskStatus([FromBody] TaskUpdateStatus taskUpdateStatus)
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }
            if (taskUpdateStatus is null)
            {
                return BadRequest("Invalid request");
            }

            bool updated = await taskService.UpdateTaskStatus(taskUpdateStatus, user.Id);

            if (!updated)
            {
                return BadRequest("Task not found or could not be updated");
            }

            return Ok(new { success = true, taskUpdateStatus.TaskId });
        }

        [HttpPost]
        [Route("[action]")]
        public async Task<IActionResult> MoveTask([FromBody] MoveTaskRequest request)
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }
            if (request == null)
            {
                return BadRequest("Invalid request");
            }

            await taskService.MoveTask(user.Id, request);
            return Ok();
        }

        [HttpPost]
        [Route("Assign")]
        public async Task<IActionResult> AssignTask([FromBody] AssignTaskRequest assignRequest)
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }
            if (assignRequest == null || !ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }
            assignRequest.UserId = user.Id;
            await taskService.AssignTask(assignRequest);
            return Ok("Task assigned successfully");
        }

        [HttpPost]
        [Route("[action]")]
        public async Task<IActionResult> ReorderTasks([FromBody] ReorderRequest reorderRequest)
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }

            if (reorderRequest == null || !ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }

            await reorderTaskService.ReorderTask(reorderRequest, user.Id);
            return Ok("Tasks reordered successfully");
        }
    }
}