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
public class AIController(
    IAIService aiService,
    UserManager<ApplicationUser> userManager,
    ILogger<AIController> logger) : Controller
{
    [HttpPost("Preview")]
    public async Task<IActionResult> Preview([FromBody] AiPreviewRequest? request, CancellationToken ct)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (request == null || request.ProjectId == Guid.Empty)
        {
            logger.LogWarning("Invalid AI preview request from user {UserId}. ModelState errors: {Errors}",
                user.Id,
                string.Join("; ", ModelState.Values.SelectMany(v => v.Errors).Select(e => e.ErrorMessage)));
            return BadRequest(new { error = "Invalid AI preview request." });
        }

        var response = await aiService.PreviewAsync(request.ProjectId, user.Id, request.Prompt, request.History, ct);
        return Ok(response);
    }

    [HttpPost("Apply")]
    public async Task<IActionResult> Apply([FromBody] AiApplyRequest? request, CancellationToken ct)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }
        if (request == null || request.ProjectId == Guid.Empty)
        {
            logger.LogWarning("Invalid AI apply request from user {UserId}. ModelState errors: {Errors}",
                user.Id,
                string.Join("; ", ModelState.Values.SelectMany(v => v.Errors).Select(e => e.ErrorMessage)));
            return BadRequest(new { error = "Invalid AI apply request." });
        }

        var result = await aiService.ApplyAsync(request.ProjectId, user.Id, request.Operations, ct);
        return Ok(result);
    }
}
