using FlowForge.Core.Domain.IdentityEntities;
using FlowForge.Core.Hubs;
using FlowForge.Core.ServiceContracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Components.RenderTree;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using System.Threading.Tasks;

namespace FlowForge.UI.Controllers
{
    [Controller]
    [Route("[controller]")]
    [Authorize]
    public class NotificationController(INotificationService notificationService, UserManager<ApplicationUser> userManager) : Controller
    {

        [HttpGet("List")]
        public async Task<IActionResult> List()
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized(new { error = "User not found" });
            }

            var notifications = await notificationService.GetNotifications(user.Id);
            var unreadCount = notifications.Count(n => !n.IsRead);
            var items = notifications.Select(n => new
            {
                notificationId = n.NotificationId,
                message = n.Message,
                notificationType = n.NotificationType.ToString(),
                projectId = n.ProjectId,
                projectTitle = n.Project?.ProjectTitle,
                isRead = n.IsRead,
                createdAt = DateTime.SpecifyKind(n.CreatedAt, DateTimeKind.Utc).ToString("O")
            });

            return Ok(new { unreadCount, items });
        }

        [HttpPost("MarkRead/{notificationId:guid}")]
        public async Task<IActionResult> MarkRead(Guid notificationId)
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized(new { error = "User not found" });
            }

            await notificationService.MarkNotificationAsRead(notificationId, user.Id);
            return Ok(new { success = true });
        }

        [HttpPost("Dismiss/{notificationId:guid}")]
        public async Task<IActionResult> Dismiss(Guid notificationId)
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized(new { error = "User not found" });
            }

            var deleted = await notificationService.DeleteNotification(notificationId, user.Id);
            return Ok(new { success = deleted });
        }

        [HttpPost("ClearAll")]
        public async Task<IActionResult> ClearAll()
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized(new { error = "User not found" });
            }

            await notificationService.DeleteAllNotifications(user.Id);
            return Ok(new { success = true });
        }

        [HttpGet]
        public async Task<IActionResult> Index()
        {
            var user = await userManager.GetUserAsync(User);

            if (user == null)
            {
                return Unauthorized("User not found");
            }
            try
            {
                var notifications = await notificationService.GetNotifications(user.Id);
                return PartialView("_NotificationPartialView", notifications);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, error = ex.Message });
            }
        }

        [HttpPost]
        [Route("[action]")]
        public async Task<IActionResult> MarkAllAsRead()
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }
            try
            {
                await notificationService.MarkAllNotificationsAsRead(user.Id);
                return Json(new { success = true });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, error = ex.Message });
            }
        }

        [HttpGet("All")]
        public async Task<IActionResult> AllNotifications()
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }
            try
            {
                var notifications = await notificationService.GetNotifications(user.Id);
                return View("AllNotifications", notifications);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, error = ex.Message });
            }
        }

        [HttpPost]
        [Route("[action]")]
        public async Task<IActionResult> DeleteNotification(Guid NotificationId)
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }
            if (NotificationId == Guid.Empty)
            {
                return BadRequest("Notification ID cannot be empty.");
            }
            bool result = await notificationService.DeleteNotification(NotificationId, user.Id);
            if (!result)
            {
                TempData["ErrorMessage"] = "Error deleting notification";
            }
            else
            {
                TempData["Message"] = "Notification deleted successfully";
            }
            var link = Request.Headers["Referer"].ToString();
            if (!string.IsNullOrEmpty(link))
            {
                if (Url.IsLocalUrl(link))
                {
                    return Redirect(link);
                }
                if (Uri.TryCreate(link, UriKind.Absolute, out var uri))
                {
                    var localPath = uri.PathAndQuery;
                    if (Url.IsLocalUrl(localPath))
                    {
                        return Redirect(localPath);
                    }
                }
            }
            return RedirectToAction("AllNotifications");
        }


        [HttpPost]
        public async Task<IActionResult> ClearNotifications()
        {
            var user = await userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized("User not found");
            }
            try
            {
                await notificationService.DeleteAllNotifications(user.Id);
                ViewBag.Message = "All notifications cleared.";
                return View("AllNotifications", new List<Core.Domain.Entities.Notification>());
            }
            catch (Exception ex)
            {
                ViewBag.ErrorMessage = $"Error clearing notifications: {ex.Message}";
                return View("AllNotifications", await notificationService.GetNotifications(user.Id));
            }
        }
    }
}
