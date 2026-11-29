using FlowForge.Core.Domain.IdentityEntities;
using FlowForge.Core.DTO;
using FlowForge.Core.ServiceContracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace FlowForge.UI.Controllers
{
    [Controller]
    [Route("[controller]")]
    [Authorize]
    public class ProjectMembersController(UserManager<ApplicationUser> userManager, IProjectService projectService, IProjectMemberService projectMemberService, INotificationService notificationService) : Controller
    {
        private readonly UserManager<ApplicationUser> _userManager = userManager;
        private readonly IProjectService _projectService = projectService;
        private readonly IProjectMemberService _projectMemberService = projectMemberService;
        private readonly INotificationService _notificationService = notificationService;

        [HttpGet]
        [Route("[action]")]
        public async Task<IActionResult> JoinRequest(Guid projectId)
        {
            var user = await _userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }

            var project = await _projectService.GetProjectById(user.Id, projectId);
            var caller = FlowForge.Core.Services.ProjectAccessGuard.RequireManager(project, user.Id);
            ViewBag.CallerRole = caller.MemberRole;

            return View(new ProjectJoinRequest { ProjectId = projectId });
        }

        [HttpPost]
        [Route("[action]")]
        public async Task<IActionResult> JoinRequest(ProjectJoinRequest JoinRequest)
        {
            var user = await _userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }

            var project = await _projectService.GetProjectById(user.Id, JoinRequest.ProjectId);
            if (project == null)
            {
                ModelState.AddModelError("projectId", "Project not found");
                return View(JoinRequest);
            }
            var caller = FlowForge.Core.Services.ProjectAccessGuard.RequireManager(project, user.Id);
            ViewBag.CallerRole = caller.MemberRole;

            if (!ModelState.IsValid)
            {
                ViewBag.Errors = ModelState.Values.SelectMany(e => e.Errors)
                    .Select(m => m.ErrorMessage);
                return View(JoinRequest);
            }
            var userToAdd = await _userManager.FindByEmailAsync(JoinRequest.UserEmail);
            if (userToAdd == null)
            {
                ModelState.AddModelError("UserEmail", "User not found");
                return View(JoinRequest);
            }

            JoinRequest.AddedUserId = userToAdd.Id;
            JoinRequest.AddedUser = userToAdd;

            JoinRequest.AddingUserId = user.Id;
            JoinRequest.AddingUser = user;

            bool result = await _projectMemberService.SendJoinRequest(JoinRequest);
            if (!result)
            {
                ModelState.AddModelError("UserEmail", "Failed to add user to project");
                return View(JoinRequest);
            }

            return RedirectToAction("Index", "Projects");
        }

        [HttpPost]
        [Route("[action]/{projectId:guid}")]
        public async Task<IActionResult> AcceptInvite(Guid projectId)
        {
            var user = await _userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }
            try
            {
                await _projectMemberService.AcceptProjectMember(projectId, user.Id);
                if (FlowForge.UI.Middleware.ExceptionHandlingMiddleware.IsApiOrAjaxRequest(Request))
                {
                    return Ok(new { success = true, projectId });
                }
                return RedirectToAction("Index", "Projects");
            }
            catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
            {
                if (FlowForge.UI.Middleware.ExceptionHandlingMiddleware.IsApiOrAjaxRequest(Request))
                {
                    return BadRequest(new { error = ex.Message });
                }
                TempData["ErrorMessage"] = $"Error accepting invite: {ex.Message}";
                return RedirectToAction("Index", "Projects");
            }
            catch (UnauthorizedAccessException ex)
            {
                if (FlowForge.UI.Middleware.ExceptionHandlingMiddleware.IsApiOrAjaxRequest(Request))
                {
                    return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
                }
                TempData["ErrorMessage"] = $"Error accepting invite: {ex.Message}";
                return RedirectToAction("Index", "Projects");
            }
            catch (KeyNotFoundException ex)
            {
                if (FlowForge.UI.Middleware.ExceptionHandlingMiddleware.IsApiOrAjaxRequest(Request))
                {
                    return NotFound(new { error = ex.Message });
                }
                TempData["ErrorMessage"] = $"Error accepting invite: {ex.Message}";
                return RedirectToAction("Index", "Projects");
            }
        }

        [HttpPost]
        [Route("[action]/{projectId:guid}")]
        public async Task<IActionResult> RejectInvite(Guid projectId)
        {
            var user = await _userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }
            try
            {
                await _projectMemberService.RejectProjectMember(projectId, user.Id);
                if (FlowForge.UI.Middleware.ExceptionHandlingMiddleware.IsApiOrAjaxRequest(Request))
                {
                    return Ok(new { success = true, projectId });
                }
                return RedirectToAction("Index", "Projects");
            }
            catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
            {
                if (FlowForge.UI.Middleware.ExceptionHandlingMiddleware.IsApiOrAjaxRequest(Request))
                {
                    return BadRequest(new { error = ex.Message });
                }
                TempData["ErrorMessage"] = $"Error rejecting invite: {ex.Message}";
                return RedirectToAction("Index", "Projects");
            }
            catch (UnauthorizedAccessException ex)
            {
                if (FlowForge.UI.Middleware.ExceptionHandlingMiddleware.IsApiOrAjaxRequest(Request))
                {
                    return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
                }
                TempData["ErrorMessage"] = $"Error rejecting invite: {ex.Message}";
                return RedirectToAction("Index", "Projects");
            }
            catch (KeyNotFoundException ex)
            {
                if (FlowForge.UI.Middleware.ExceptionHandlingMiddleware.IsApiOrAjaxRequest(Request))
                {
                    return NotFound(new { error = ex.Message });
                }
                TempData["ErrorMessage"] = $"Error rejecting invite: {ex.Message}";
                return RedirectToAction("Index", "Projects");
            }
        }

        [HttpPost]
        [Route("[action]")]
        public async Task<IActionResult> RemoveMember([FromBody] RemoveMemberJsonRequest? jsonRequest, Guid projectId, Guid memberId)
        {
            var effectiveProjectId = jsonRequest?.ProjectId ?? projectId;
            var effectiveMemberId = jsonRequest?.MemberId ?? memberId;
            var user = await _userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized(new { error = "User not found" });
            }

            await _projectMemberService.RemoveProjectMember(effectiveProjectId, effectiveMemberId, user.Id);
            await _notificationService.NotifyBoardChanged(effectiveProjectId);

            if (FlowForge.UI.Middleware.ExceptionHandlingMiddleware.IsApiOrAjaxRequest(Request))
            {
                return Ok(new { success = true, leftProject = user.Id == effectiveMemberId });
            }

            if (user.Id == effectiveMemberId)
            {
                return RedirectToAction("Index", "Projects");
            }
            return RedirectToAction("Tasks", "Tasks", new { projectId = effectiveProjectId });
        }
    }
}
