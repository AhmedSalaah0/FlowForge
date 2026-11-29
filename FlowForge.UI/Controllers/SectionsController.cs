using FlowForge.Core.Domain.IdentityEntities;
using FlowForge.Core.DTO;
using FlowForge.Core.ServiceContracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace FlowForge.UI.Controllers;

[Controller]
[Route("[controller]")]
[Authorize]
public class SectionsController(
    UserManager<ApplicationUser> userManager,
    ISectionService sectionService,
    INotificationService notificationService) : Controller
{
    [HttpPost]
    [HttpPost("Create")]
    public async Task<IActionResult> AddSection([FromBody] SectionAddRequest sectionAddRequest)
    {
        var user = await userManager.GetUserAsync(User);
        if (user is null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (sectionAddRequest == null || !ModelState.IsValid || string.IsNullOrWhiteSpace(sectionAddRequest.SectionName))
        {
            return BadRequest(new { error = "Section name is required." });
        }

        sectionAddRequest.SectionName = sectionAddRequest.SectionName.Trim();
        sectionAddRequest.CreatedBy = user;
        var result = await sectionService.AddSection(user.Id, sectionAddRequest);
        await notificationService.NotifyBoardChanged(sectionAddRequest.ProjectId);
        return Ok(new { sectionId = result.SectionId, sectionName = result.SectionName, projectId = result.ProjectId });
    }

    [HttpPost("DeleteSection")]
    [HttpPost("Delete")]
    public async Task<IActionResult> DeleteSection([FromBody] DeleteSectionJsonRequest request)
    {
        var user = await userManager.GetUserAsync(User);
        if (user is null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (request == null || request.SectionId == Guid.Empty || request.ProjectId == Guid.Empty)
        {
            return BadRequest(new { error = "Invalid section or project ID" });
        }

        var deleted = await sectionService.DeleteSection(user.Id, request.ProjectId, request.SectionId);
        if (deleted)
        {
            await notificationService.NotifyBoardChanged(request.ProjectId);
        }
        return Ok(new { success = true });
    }

    [HttpPost("EditSectionName")]
    public async Task<IActionResult> EditSectionName([FromBody] SectionUpdateRequest sectionUpdateRequest)
    {
        var user = await userManager.GetUserAsync(User);
        if (user is null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (sectionUpdateRequest == null || !ModelState.IsValid || string.IsNullOrWhiteSpace(sectionUpdateRequest.SectionName))
        {
            return BadRequest(new { error = "Invalid section ID or name" });
        }

        sectionUpdateRequest.SectionName = sectionUpdateRequest.SectionName.Trim();
        var updated = await sectionService.EditSectionName(user.Id, sectionUpdateRequest);
        await notificationService.NotifyBoardChanged(sectionUpdateRequest.ProjectId);
        return Ok(new { success = true, sectionId = updated.SectionId, sectionName = updated.SectionName });
    }
}
