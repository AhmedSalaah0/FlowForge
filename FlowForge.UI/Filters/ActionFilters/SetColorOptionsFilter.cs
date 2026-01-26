using FlowForge.UI.Controllers;
using Microsoft.AspNetCore.Mvc.Filters;


namespace FlowForge.UI.Filters.ActionFilters;


public class SetColorOptionsFilter(ILogger<SetColorOptionsFilter> logger) : IAsyncActionFilter
{
    private readonly ILogger<SetColorOptionsFilter> _logger = logger;
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var controller = (ProjectsController)context.Controller;
        controller.ViewBag.ColorOptions = new List<string>
        {
            "#F72585", // Neon Pink
            "#7209B7", // Deep Violet
            "#4361EE", // Bright Blue
            "#4CC9F0", // Sky Cyan
            "#F3722C", // Neon Orange
            "#F9C74F", // Neon Yellow
            "#90BE6D", // Pistachio Green
            "#4D908E", // Teal
        };
        await next();
        _logger.LogInformation("SetColorOptionsFilter executed");
    }
}