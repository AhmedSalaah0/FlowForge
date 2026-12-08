using System.Text.Json;
using System.Text.Json.Serialization;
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
    IUserAiSettingsService userAiSettingsService,
    UserManager<ApplicationUser> userManager,
    ILogger<AIController> logger) : Controller
{
    [HttpGet("Settings")]
    [HttpHead("Settings")]
    public async Task<IActionResult> Settings(CancellationToken ct)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Challenge();
        }

        var settings = await userAiSettingsService.GetSettingsAsync(user.Id, ct);
        return View(settings);
    }

    [HttpGet("Settings/Status")]
    public async Task<IActionResult> SettingsStatus(CancellationToken ct)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }

        var settings = await userAiSettingsService.GetSettingsAsync(user.Id, ct);
        return Ok(settings);
    }

    [HttpPost("Settings")]
    public async Task<IActionResult> SaveSettings([FromBody] UpdateUserAiSettingsRequest? request, CancellationToken ct)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }

        if (request == null || !ModelState.IsValid)
        {
            return BadRequest(new { error = "Invalid AI settings request." });
        }

        var updated = await userAiSettingsService.SaveSettingsAsync(user.Id, request, ct);
        return Ok(updated);
    }

    [HttpPost("Settings/Reset")]
    public async Task<IActionResult> ResetSettings(CancellationToken ct)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }

        var updated = await userAiSettingsService.ResetToDefaultAsync(user.Id, ct);
        return Ok(updated);
    }

    [HttpPost("Settings/Test")]
    public async Task<IActionResult> TestConnection([FromBody] UpdateUserAiSettingsRequest? request, CancellationToken ct)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }

        if (!ModelState.IsValid)
        {
            return BadRequest(new { error = "Invalid AI settings request." });
        }

        var result = await aiService.TestConnectionAsync(user.Id, request, ct);
        return Ok(result);
    }

    [HttpPost("Settings/Models")]
    public async Task<IActionResult> FetchModels([FromBody] FetchAiModelsRequest? request, CancellationToken ct)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return Unauthorized(new { error = "User not found" });
        }

        if (request == null || !ModelState.IsValid)
        {
            return BadRequest(new { error = "Invalid model discovery request." });
        }

        var result = await aiService.FetchAvailableModelsAsync(user.Id, request, ct);
        return Ok(result);
    }

    private static readonly JsonSerializerOptions SseJsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Converters = { new JsonStringEnumConverter() }
    };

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

    [HttpPost("PreviewStream")]
    public async Task PreviewStream([FromBody] AiPreviewRequest? request, CancellationToken ct)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            Response.StatusCode = StatusCodes.Status401Unauthorized;
            Response.ContentType = "application/json";
            await Response.WriteAsJsonAsync(new { error = "User not found" }, ct);
            return;
        }

        if (request == null || request.ProjectId == Guid.Empty)
        {
            logger.LogWarning("Invalid AI preview stream request from user {UserId}.", user.Id);
            Response.StatusCode = StatusCodes.Status400BadRequest;
            Response.ContentType = "application/json";
            await Response.WriteAsJsonAsync(new { error = "Invalid AI preview request." }, ct);
            return;
        }

        Response.ContentType = "text/event-stream; charset=utf-8";
        Response.Headers.CacheControl = "no-cache, no-store";
        Response.Headers["X-Accel-Buffering"] = "no";

        async Task WriteEventAsync(AiStreamEventDto evt, CancellationToken token)
        {
            var json = JsonSerializer.Serialize(evt, SseJsonOptions);
            await Response.WriteAsync($"data: {json}\n\n", token);
            await Response.Body.FlushAsync(token);
        }

        try
        {
            var result = await aiService.PreviewStreamAsync(
                request.ProjectId,
                user.Id,
                request.Prompt,
                request.History,
                evt => WriteEventAsync(evt, ct),
                ct);

            await WriteEventAsync(new AiStreamEventDto
            {
                Type = "result",
                Result = result
            }, ct);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            // Client closed stream cleanly.
        }
        catch (Exception ex)
        {
            var (statusCode, errorMessage) = ex switch
            {
                UnauthorizedAccessException => (StatusCodes.Status403Forbidden, "Access denied."),
                KeyNotFoundException => (StatusCodes.Status404NotFound, "Resource not found."),
                ArgumentException argEx => (StatusCodes.Status400BadRequest, argEx.Message),
                InvalidOperationException invEx => (StatusCodes.Status400BadRequest, invEx.Message),
                _ => (StatusCodes.Status500InternalServerError, "An unexpected error occurred.")
            };

            if (statusCode == StatusCodes.Status500InternalServerError)
            {
                logger.LogError(ex, "Unexpected error during AI PreviewStream for user {UserId}.", user.Id);
            }
            else
            {
                logger.LogWarning(ex, "AI PreviewStream error for user {UserId}: {Message}", user.Id, errorMessage);
            }

            if (!Response.HasStarted)
            {
                Response.StatusCode = statusCode;
                Response.ContentType = "application/json";
                await Response.WriteAsJsonAsync(new { error = errorMessage }, CancellationToken.None);
            }
            else
            {
                await WriteEventAsync(new AiStreamEventDto
                {
                    Type = "error",
                    Text = errorMessage
                }, CancellationToken.None);
            }
        }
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
