using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.IdentityEntities;
using FlowForge.Core.DTO;
using FlowForge.Core.Enums;
using FlowForge.Core.ServiceContracts;
using FlowForge.UI.Filters.ActionFilters;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace FlowForge.UI.Controllers
{
    [Controller]
    [Route("[controller]")]
    [Authorize]
    public class ProjectsController(IProjectService projectService, ITaskService taskService, INotificationService notificationService, UserManager<ApplicationUser> userManager) : Controller
    {
        [HttpGet("")]
        [HttpHead("")]
        [HttpGet("Index")]
        [HttpHead("Index")]
        public async Task<IActionResult> Index()
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null) return Unauthorized();
            var projects = await projectService.GetProjects(user.Id);

            var notifications = await notificationService.GetNotifications(user.Id);
            ViewBag.Notifications = notifications;
            if (projects == null)
            {
                return BadRequest("Error");
            }

            return View(projects);
        }
        
        [HttpGet]
        [Route("projects")]
        [TypeFilter(typeof(SetColorOptionsFilter))]
        public IActionResult CreateProject()
        {
            return View();
        }

        [HttpPost]
        [Route("projects")]
        public async Task<IActionResult> CreateProject(ProjectAddRequest projectAddRequest)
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
            projectAddRequest.CreatedById = user.Id;
            await projectService.CreateProject(projectAddRequest);
            return RedirectToAction("Index");
        }

        [HttpGet]
        [Route("projects/Edit")]
        [TypeFilter(typeof(SetColorOptionsFilter))]
        public async Task<IActionResult> EditProject(Guid projectId)
        {
            if (projectId == Guid.Empty)
            {
                return BadRequest("Project ID cannot be empty");
            }
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized();
            }    
            var project = await projectService.GetProjectById(user.Id, projectId);
            if (project == null)
            {
                return NotFound("Project not found");
            }

            var member = project.ProjectMembers?.FirstOrDefault(u =>
                u.MemberId == user.Id &&
                (u.MembershipStatus == MembershipStatus.ACCEPTED || u.MemberRole == ProjectRole.Creator));
            if (member == null || (member.MemberRole != ProjectRole.Creator && member.MemberRole != ProjectRole.Moderator))
            {
                TempData["ErrorMessage"] = "You do not have permission to edit this project.";
                return RedirectToAction("Index");
            }
            return View("EditProject", project);
        }

        [HttpPost]
        [Route("projects/Edit")]
        [TypeFilter(typeof(SetColorOptionsFilter))]
        public async Task<IActionResult> EditProject(Guid projectId, ProjectUpdateRequest projectUpdateRequest)
        {
            var effectiveProjectId = projectId != Guid.Empty ? projectId : projectUpdateRequest.ProjectId;
            if (!ModelState.IsValid)
            {
                ViewBag.Errors = ModelState.Values.SelectMany(e => e.Errors)
                    .Select(m => m.ErrorMessage);
                return View("EditProject", new ProjectResponse
                {
                    ProjectId = effectiveProjectId,
                    ProjectTitle = projectUpdateRequest.ProjectTitle,
                    SelectedColor = projectUpdateRequest.SelectedColor
                });
            }
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized();
            }
            projectUpdateRequest.ProjectId = effectiveProjectId;
            projectUpdateRequest.UserId = user.Id;
            await projectService.UpdateProject(effectiveProjectId, projectUpdateRequest);
            return RedirectToAction("Index");
        }

        [HttpPost]
        [Route("delete/{projectId}")]
        public async Task<IActionResult> DeleteProject(Guid projectId)
        {
            var user = await userManager.GetUserAsync(User);
            if (user is null)
            {
                return Unauthorized();
            }    
            var project = await projectService.GetProjectById(user.Id, projectId);
            if (project == null)
            {
                return NotFound();
            }
            bool result = await projectService.DeleteProject(user.Id, projectId);
            if (!result)
            {
                TempData["ErrorMessage"] = "Failed to delete project.";
                return RedirectToAction("Index");
            }
            return RedirectToAction("Index");
        }

        [HttpPost]
        [Route("leave/{projectId}")]
        public async Task<IActionResult> LeaveProject(Guid projectId)
        {
            var user = await userManager.GetUserAsync(User);
            if (user is null)
            {
                return Unauthorized();
            }
            bool result = await projectService.LeaveProject(user.Id, projectId);
            if (!result)
            {
                TempData["ErrorMessage"] = "Failed to leave project.";
            }
            return RedirectToAction("Index");
        }

        [HttpPost]
        public async Task<IActionResult> JoinProject(Guid projectId)
        {
            var user = await userManager.GetUserAsync(User);
            if (user is null)
            {
                return Unauthorized();
            }
            var project = await projectService.GetProjectById(user.Id, projectId);
            if (project == null)
            {
                return NotFound();
            }
            if (project.ProjectVisibility != ProjectVisibility.Public)
            {
                return Forbid();
            }
            var result = await projectService.AddProjectMember(new ProjectMemberAddRequest
            {
                ProjectId = projectId,
                MemberId = user.Id,
                MemberRole = ProjectRole.Member
            });
            if (!result)
            {
                TempData["ErrorMessage"] = "Failed to join project.";
                return RedirectToAction("Index");
            }
            return RedirectToAction("Tasks", "Tasks", new { projectId });
        }

        [HttpPost]
        [Route("change-visibility")]
        public async Task<IActionResult> ChangeVisibility()
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized(new { error = "User not found" });
            }

            ChangeVisibilityRequest? request = null;
            if (Request.HasJsonContentType())
            {
                try
                {
                    request = await Request.ReadFromJsonAsync<ChangeVisibilityRequest>();
                }
                catch (System.Text.Json.JsonException)
                {
                    request = null;
                }
            }
            else if (Request.HasFormContentType)
            {
                var form = await Request.ReadFormAsync();
                if (Guid.TryParse(form["ProjectId"], out var projectId))
                {
                    request = new ChangeVisibilityRequest
                    {
                        ProjectId = projectId,
                        ProjectVisibility = form["ProjectVisibility"].ToString()
                    };
                }
            }

            if (request == null || request.ProjectId == Guid.Empty || string.IsNullOrWhiteSpace(request.ProjectVisibility))
            {
                if (FlowForge.UI.Middleware.ExceptionHandlingMiddleware.IsApiOrAjaxRequest(Request))
                {
                    return BadRequest(new { error = "Invalid visibility request." });
                }
                TempData["ErrorMessage"] = "Invalid visibility request.";
                return RedirectToAction("Index");
            }

            request.UserId = user.Id;
            var updated = await projectService.ChangeVisibility(request);
            await notificationService.NotifyBoardChanged(request.ProjectId);

            if (FlowForge.UI.Middleware.ExceptionHandlingMiddleware.IsApiOrAjaxRequest(Request))
            {
                return Ok(new { success = true, visibility = updated.ProjectVisibility.ToString() });
            }

            return RedirectToAction("Tasks", "Tasks", new { projectId = request.ProjectId });
        }
    }
}