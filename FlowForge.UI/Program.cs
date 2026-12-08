using FlowForge.Core.Domain.IdentityEntities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.Hubs;
using FlowForge.Core.ServiceContracts;
using FlowForge.Core.Services;
using FlowForge.Infrastructure.DatabaseContext;
using FlowForge.Infrastructure.Repositories;
using FlowForge.Infrastructure.Services;
using FlowForge.UI.Middleware;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity.UI.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Serilog;
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSignalR(options => {
    options.EnableDetailedErrors = builder.Environment.IsDevelopment();
    options.MaximumReceiveMessageSize = 102400; // 100 KB
    options.ClientTimeoutInterval = TimeSpan.FromSeconds(30);
    options.KeepAliveInterval = TimeSpan.FromSeconds(15);
});
builder.Services.AddControllersWithViews(options =>
{
    options.Filters.Add(new AutoValidateAntiforgeryTokenAttribute());
});
builder.Services.AddMemoryCache();
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException("Connection string 'DefaultConnection' is not configured.");
}
var dbPassword = builder.Configuration["DB_PASSWORD"];
if (!string.IsNullOrWhiteSpace(dbPassword))
{
    var csb = new SqlConnectionStringBuilder(connectionString)
    {
        Password = dbPassword,
        IntegratedSecurity = false
    };
    var dbUser = builder.Configuration["DB_USER"];
    if (!string.IsNullOrWhiteSpace(dbUser))
    {
        csb.UserID = dbUser;
    }
    if (string.IsNullOrWhiteSpace(csb.UserID))
    {
        throw new InvalidOperationException("DB_PASSWORD is set, but no User ID is configured in DefaultConnection or DB_USER.");
    }
    connectionString = csb.ConnectionString;
}

builder.Services.AddDbContext<ApplicationDbContext>(options =>
{
    options.UseSqlServer(connectionString);
    if (builder.Environment.IsDevelopment())
    {
        options.EnableSensitiveDataLogging();
        options.EnableDetailedErrors();
    }
});

builder.Services.AddDataProtection()
    .PersistKeysToDbContext<ApplicationDbContext>()
    .SetApplicationName("FlowForge");

var logPath = Path.Combine(builder.Environment.ContentRootPath, "App_Data", "app.log");
Log.Logger = new LoggerConfiguration()
    .WriteTo.File(logPath, rollingInterval: RollingInterval.Day)
    .MinimumLevel.Information()
    .CreateLogger();

builder.Host.UseSerilog();

builder.Services.AddIdentity<ApplicationUser, ApplicationRole>(options =>
{
    options.Password.RequiredUniqueChars = 0;
    options.Password.RequireUppercase = false;
})
    .AddEntityFrameworkStores<ApplicationDbContext>()

    .AddDefaultTokenProviders()

    .AddUserStore<UserStore<ApplicationUser, ApplicationRole, ApplicationDbContext, Guid>>()

    .AddRoleStore<RoleStore<ApplicationRole, ApplicationDbContext, Guid>>();

builder.Services.AddAuthorization(options =>
{
    options.FallbackPolicy = new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .Build();

    options.AddPolicy("NotAuthenticated", policy =>
    {
        policy.RequireAssertion(context => { 
            return !context.User.Identity.IsAuthenticated;
        });
    });
});


builder.Services.ConfigureApplicationCookie(options =>
{
    options.ExpireTimeSpan = TimeSpan.FromDays(14);
    options.SlidingExpiration = true;
    options.LoginPath = "/Account/Login";

    options.Events.OnSigningIn = context =>
    {
        var authProp = context.Properties;

        if (authProp.IsPersistent == false)
        {
            authProp.ExpiresUtc = null;
        }
        return Task.CompletedTask;
    };

    options.Events.OnRedirectToLogin = context =>
    {
        if (ExceptionHandlingMiddleware.IsApiOrAjaxRequest(context.Request))
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            context.Response.ContentType = "application/json";
            return context.Response.WriteAsync("{\"error\":\"Authentication required.\"}");
        }
        context.Response.Redirect(context.RedirectUri);
        return Task.CompletedTask;
    };

    options.Events.OnRedirectToAccessDenied = context =>
    {
        if (ExceptionHandlingMiddleware.IsApiOrAjaxRequest(context.Request))
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            context.Response.ContentType = "application/json";
            return context.Response.WriteAsync("{\"error\":\"Access denied.\"}");
        }
        context.Response.Redirect(context.RedirectUri);
        return Task.CompletedTask;
    };
});

builder.Services.Configure<EmailSettings>(
    builder.Configuration.GetSection("EmailSettings"));

builder.Services.AddScoped<IProjectRepository, ProjectRepository>();
builder.Services.AddScoped<ITaskRepository, TaskRepository>();
builder.Services.AddScoped<ISectionRepository, SectionRepository>();
builder.Services.AddScoped<IProjectMemberRepository, ProjectMemberRepository>();
builder.Services.AddScoped<INotificationRepository, NotificationRepository>();
builder.Services.AddScoped<IProjectService, ProjectService>();
builder.Services.AddScoped<ITaskService, TaskService>();
builder.Services.AddScoped<ISectionService, SectionService>();
builder.Services.AddScoped<IProjectMemberService, ProjectMemberService>();
builder.Services.AddScoped<INotificationService, NotificationService>();
builder.Services.AddScoped<IReorderTaskService, ReorderTaskService>();
builder.Services.AddScoped<IUserAiSettingsRepository, UserAiSettingsRepository>();
builder.Services.AddSingleton<IApiKeyProtector, DataProtectionApiKeyProtector>();
builder.Services.AddScoped<IUserAiSettingsService, UserAiSettingsService>();
builder.Services.AddTransient<IEmailSender, EmailService>();
var openRouterTimeoutSeconds = builder.Configuration.GetValue<int?>("OpenRouter:TimeoutSeconds") ?? 120;
if (openRouterTimeoutSeconds < 15)
{
    openRouterTimeoutSeconds = 15;
}
builder.Services.AddHttpClient<IAIService, AIService>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(openRouterTimeoutSeconds);
})
.ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
{
    AllowAutoRedirect = false,
    PooledConnectionLifetime = TimeSpan.FromMinutes(2),
    ConnectCallback = AiEndpointValidator.ConnectWithSsrfValidationAsync
});
builder.Services.AddHostedService<FlowForge.Infrastructure.Services.ScheduledTaskHostedService>();

var app = builder.Build();

var autoMigrate = app.Configuration.GetValue("Database:AutoMigrateOnStartup", true);
if (autoMigrate)
{
    using var scope = app.Services.CreateScope();
    var startupLogger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("Startup");
    try
    {
        var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var pendingMigrations = (await dbContext.Database.GetPendingMigrationsAsync()).ToList();
        if (pendingMigrations.Count > 0)
        {
            startupLogger.LogInformation(
                "Applying {Count} pending EF Core migration(s): {Migrations}",
                pendingMigrations.Count,
                string.Join(", ", pendingMigrations));
            await dbContext.Database.MigrateAsync();
            startupLogger.LogInformation("Database migrations applied successfully.");
        }
    }
    catch (Exception ex)
    {
        startupLogger.LogError(ex, "Failed to apply pending EF Core database migrations on startup.");
        Log.CloseAndFlush();
        throw;
    }
}

if (app.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();
}
app.UseExceptionHandling();
if (!app.Environment.IsDevelopment())
{
    app.UseStatusCodePagesWithReExecute("/Error", "?code={0}");
}

app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();
app.MapHub<NotificationHub>("/notification-hub");

app.MapControllers();

await app.RunAsync();