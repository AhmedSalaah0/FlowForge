using System.Text.Json;

namespace FlowForge.UI.Middleware
{
    public class ExceptionHandlingMiddleware
    {
        private readonly RequestDelegate _next;
        private readonly ILogger<ExceptionHandlingMiddleware> _logger;
        private readonly IWebHostEnvironment _environment;

        public ExceptionHandlingMiddleware(
            RequestDelegate next,
            ILogger<ExceptionHandlingMiddleware> logger,
            IWebHostEnvironment environment)
        {
            _next = next;
            _logger = logger;
            _environment = environment;
        }

        public static bool IsApiOrAjaxRequest(HttpRequest request)
        {
            var accept = request.Headers.Accept.ToString();
            var requestedWith = request.Headers["X-Requested-With"].ToString();
            return accept.Contains("application/json", StringComparison.OrdinalIgnoreCase)
                || string.Equals(requestedWith, "XMLHttpRequest", StringComparison.OrdinalIgnoreCase)
                || request.ContentType?.Contains("application/json", StringComparison.OrdinalIgnoreCase) == true;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            try
            {
                await _next(context);
            }
            catch (UnauthorizedAccessException ex)
            {
                _logger.LogError(ex, "Unauthorized access error occurred.");
                await HandleExceptionResponse(context, StatusCodes.Status403Forbidden, "Access denied.");
            }
            catch (KeyNotFoundException ex)
            {
                _logger.LogError(ex, "Resource not found error occurred.");
                await HandleExceptionResponse(context, StatusCodes.Status404NotFound, "Resource not found.");
            }
            catch (ArgumentException ex)
            {
                _logger.LogWarning(ex, "Invalid request argument.");
                await HandleExceptionResponse(context, StatusCodes.Status400BadRequest, ex.Message);
            }
            catch (InvalidOperationException ex)
            {
                _logger.LogWarning(ex, "Invalid operation.");
                await HandleExceptionResponse(context, StatusCodes.Status400BadRequest, ex.Message);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "An unexpected error occurred.");
                if (_environment.IsDevelopment() && !IsApiOrAjaxRequest(context.Request))
                {
                    throw;
                }
                await HandleExceptionResponse(context, StatusCodes.Status500InternalServerError, "An unexpected error occurred.");
            }
        }

        private static async Task HandleExceptionResponse(HttpContext context, int statusCode, string message)
        {
            if (context.Response.HasStarted) return;

            context.Response.StatusCode = statusCode;
            if (IsApiOrAjaxRequest(context.Request))
            {
                context.Response.ContentType = "application/json";
                await context.Response.WriteAsync(JsonSerializer.Serialize(new { error = message }));
            }
            else
            {
                context.Response.Redirect($"/Error?code={statusCode}");
            }
        }
    }

    public static class ExceptionHandlingMiddlewareExtensions
    {
        public static IApplicationBuilder UseExceptionHandling(this IApplicationBuilder builder)
        {
            return builder.UseMiddleware<ExceptionHandlingMiddleware>();
        }
    }
}
