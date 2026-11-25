using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.Enums;
using FlowForge.Core.ServiceContracts;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace FlowForge.Core.Services;

public class AIService(
    HttpClient httpClient,
    IConfiguration configuration,
    ITaskRepository taskRepository,
    IProjectService projectService,
    INotificationService notificationService,
    IMemoryCache memoryCache) : IAIService
{
    private const int MinPromptLength = 10;
    private const int MaxPromptLength = 3000;
    private const int MaxSectionsPerBatch = 25;
    private const int MaxTasksPerBatch = 150;
    private const int MaxSectionNameLength = 120;
    private const int MaxTaskTitleLength = 250;
    private static readonly TimeSpan CooldownWindow = TimeSpan.FromSeconds(5);

    public async Task<AiPreviewResponse> PreviewAsync(Guid projectId, Guid userId, string prompt, CancellationToken ct = default)
    {
        var project = await projectService.GetProjectById(userId, projectId);
        ProjectAccessGuard.RequireManager(project, userId);

        var trimmedPrompt = (prompt ?? string.Empty).Trim();
        if (trimmedPrompt.Length < MinPromptLength)
        {
            return new AiPreviewResponse
            {
                IsClarification = true,
                Reply = "Could you please provide at least 10 characters describing what you want to plan or update?"
            };
        }

        if (trimmedPrompt.Length > MaxPromptLength)
        {
            throw new ArgumentException($"Prompt cannot exceed {MaxPromptLength} characters.");
        }

        var cooldownKey = $"ai-cooldown:{userId}";
        if (memoryCache.TryGetValue(cooldownKey, out _))
        {
            throw new InvalidOperationException("Please wait a few seconds before sending another AI request.");
        }
        memoryCache.Set(cooldownKey, true, CooldownWindow);

        var apiKey = configuration["OpenRouterApiKey"];
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            return new AiPreviewResponse
            {
                IsClarification = true,
                Reply = "OpenRouter API key is not configured."
            };
        }

        var board = await taskRepository.GetProjectBoardAsync(projectId)
            ?? throw new KeyNotFoundException("Project not found.");

        var existingBoardData = board.Sections.Select(sec => new
        {
            sectionId = sec.SectionId,
            sectionName = sec.SectionName,
            tasks = board.Tasks
                .Where(t => t.SectionId == sec.SectionId)
                .Select(t => new
                {
                    taskId = t.TaskId,
                    title = t.Title,
                    description = t.Description,
                    status = t.Status
                })
        });

        var existingJson = JsonSerializer.Serialize(existingBoardData);
        var model = configuration["OpenRouter:Model"] ?? "z-ai/glm-5.2:free";

        var requestBody = new
        {
            model,
            messages = new[]
            {
                new
                {
                    role = "system",
                    content = $$"""
                    You are FlowForge Assistant. Propose section and task changes for the project based on the user's request and the existing project structure.

                    EXISTING PROJECT DATA:
                    {{existingJson}}

                    RULES:
                    - Leave unrelated existing sections and tasks untouched (omit them from the output).
                    - Only propose "Delete" when the user explicitly asks to clean up, replace, or remove existing sections or tasks.
                    - Only reuse existing sectionId / taskId values from EXISTING PROJECT DATA when proposing "Edit" or "Delete".
                    - For new sections use "sectionAction": "Create" with an empty/null "sectionId".
                    - For new tasks use "taskAction": "Create" with an empty/null "taskId".
                    - Keep sectionName under 120 chars and task title under 250 chars.

                    OUTPUT FORMAT (RAW JSON ONLY, NO MARKDOWN FENCES):
                    [
                      {
                        "sectionName": "string",
                        "sectionId": "guid or null",
                        "sectionAction": "Create" | "Edit" | "Delete",
                        "tasks": [
                          {
                            "taskAction": "Create" | "Edit" | "Delete",
                            "taskId": "guid or null",
                            "title": "string",
                            "description": "string",
                            "status": "Pending" | "In_Progress" | "Completed"
                          }
                        ]
                      }
                    ]

                    If the request cannot possibly be interpreted, reply with a single concise clarifying question in plain text.
                    """
                },
                new
                {
                    role = "user",
                    content = trimmedPrompt
                }
            }
        };

        using var httpRequest = new HttpRequestMessage(HttpMethod.Post, "https://openrouter.ai/api/v1/chat/completions")
        {
            Content = new StringContent(JsonSerializer.Serialize(requestBody), Encoding.UTF8, "application/json")
        };
        httpRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
        httpRequest.Headers.TryAddWithoutValidation("HTTP-Referer", "https://flowforge.com");
        httpRequest.Headers.TryAddWithoutValidation("X-Title", "FlowForge");

        string content;
        try
        {
            var response = await httpClient.SendAsync(httpRequest, ct);
            response.EnsureSuccessStatusCode();

            var responseString = await response.Content.ReadAsStringAsync(ct);
            using var doc = JsonDocument.Parse(responseString);
            content = doc.RootElement
                .GetProperty("choices")[0]
                .GetProperty("message")
                .GetProperty("content")
                .GetString() ?? string.Empty;
        }
        catch (Exception ex) when (ex is TaskCanceledException or TimeoutException)
        {
            return new AiPreviewResponse
            {
                IsClarification = true,
                Reply = "The AI request timed out. Please try a shorter or more focused prompt."
            };
        }
        catch
        {
            return new AiPreviewResponse
            {
                IsClarification = true,
                Reply = "Unable to reach the AI service right now. Please try again shortly."
            };
        }

        var cleanedJson = StripMarkdownFences(content);
        List<AIGeneratedSection>? parsedSections;
        try
        {
            var jsonOptions = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                Converters = { new JsonStringEnumConverter() }
            };
            parsedSections = JsonSerializer.Deserialize<List<AIGeneratedSection>>(cleanedJson, jsonOptions);
        }
        catch
        {
            return new AiPreviewResponse
            {
                IsClarification = true,
                Reply = string.IsNullOrWhiteSpace(content)
                    ? "Could not parse AI response. Please rephrase your request."
                    : content.Trim()
            };
        }

        if (parsedSections == null || parsedSections.Count == 0)
        {
            return new AiPreviewResponse
            {
                IsClarification = true,
                Reply = string.IsNullOrWhiteSpace(content) ? "No changes proposed." : content.Trim()
            };
        }

        var validSectionIds = board.Sections.Select(s => s.SectionId).ToHashSet();
        var validTaskIds = board.Tasks.Select(t => t.TaskId).ToHashSet();
        var sanitizedSections = new List<AiSectionOperationDto>();
        int tempCounter = 0;

        foreach (var rawSec in parsedSections)
        {
            var secName = (rawSec.SectionName ?? string.Empty).Trim();
            Guid? parsedSectionId = Guid.TryParse(rawSec.SectionId, out var sid) ? sid : null;

            if (rawSec.SectionAction is AiAction.EDIT or AiAction.DELETE)
            {
                if (!parsedSectionId.HasValue || !validSectionIds.Contains(parsedSectionId.Value))
                {
                    continue; // Drop hallucinated or foreign section ID
                }
                if (rawSec.SectionAction == AiAction.EDIT && string.IsNullOrWhiteSpace(secName))
                {
                    secName = board.Sections.First(s => s.SectionId == parsedSectionId.Value).SectionName;
                }
            }
            else if (string.IsNullOrWhiteSpace(secName))
            {
                continue;
            }

            if (secName.Length > MaxSectionNameLength)
            {
                secName = secName[..MaxSectionNameLength];
            }

            var secOp = new AiSectionOperationDto
            {
                SectionAction = rawSec.SectionAction,
                SectionId = rawSec.SectionAction == AiAction.CREATE ? null : parsedSectionId,
                ClientTempId = rawSec.SectionAction == AiAction.CREATE ? $"new-sec-{++tempCounter}" : null,
                SectionName = secName
            };

            if (rawSec.SectionAction != AiAction.DELETE && rawSec.Tasks != null)
            {
                foreach (var rawTask in rawSec.Tasks)
                {
                    var title = (rawTask.Title ?? string.Empty).Trim();
                    Guid? parsedTaskId = Guid.TryParse(rawTask.TaskId, out var tid) ? tid : null;

                    if (rawTask.TaskAction is AiAction.EDIT or AiAction.DELETE)
                    {
                        if (!parsedTaskId.HasValue || !validTaskIds.Contains(parsedTaskId.Value))
                        {
                            continue; // Drop hallucinated or foreign task ID
                        }
                        if (string.IsNullOrWhiteSpace(title))
                        {
                            title = board.Tasks.First(t => t.TaskId == parsedTaskId.Value).Title;
                        }
                    }
                    else if (string.IsNullOrWhiteSpace(title))
                    {
                        continue;
                    }

                    if (title.Length > MaxTaskTitleLength)
                    {
                        title = title[..MaxTaskTitleLength];
                    }

                    var parsedStatus = Enum.TryParse<ProjectTaskStatus>(rawTask.Status, true, out var st)
                        ? st
                        : ProjectTaskStatus.Pending;

                    secOp.Tasks.Add(new AiTaskOperationDto
                    {
                        TaskAction = rawTask.TaskAction,
                        TaskId = rawTask.TaskAction == AiAction.CREATE ? null : parsedTaskId,
                        Title = title,
                        Description = rawTask.Description?.Trim(),
                        Status = parsedStatus
                    });
                }
            }

            sanitizedSections.Add(secOp);
        }

        if (sanitizedSections.Count == 0)
        {
            return new AiPreviewResponse
            {
                IsClarification = true,
                Reply = "The AI did not return any valid actions for this project. Try describing the tasks you want to add."
            };
        }

        return new AiPreviewResponse
        {
            IsClarification = false,
            Sections = sanitizedSections
        };
    }

    public async Task<AiApplyResult> ApplyAsync(Guid projectId, Guid userId, List<AiSectionOperationDto> operations, CancellationToken ct = default)
    {
        var project = await projectService.GetProjectById(userId, projectId);
        ProjectAccessGuard.RequireManager(project, userId);

        if (operations == null || operations.Count == 0)
        {
            throw new ArgumentException("Select at least one operation to apply.");
        }

        if (operations.Count > MaxSectionsPerBatch)
        {
            throw new ArgumentException($"Cannot apply more than {MaxSectionsPerBatch} section operations in one batch.");
        }

        int totalTasks = operations.Sum(o => o.Tasks?.Count ?? 0);
        if (totalTasks > MaxTasksPerBatch)
        {
            throw new ArgumentException($"Cannot apply more than {MaxTasksPerBatch} task operations in one batch.");
        }

        foreach (var op in operations)
        {
            op.Tasks ??= [];
            var trimmedSecName = (op.SectionName ?? string.Empty).Trim();
            if (op.ApplySectionAction && op.SectionAction is AiAction.CREATE or AiAction.EDIT)
            {
                if (string.IsNullOrWhiteSpace(trimmedSecName) || trimmedSecName.Length > MaxSectionNameLength)
                {
                    throw new ArgumentException($"Section name must be between 1 and {MaxSectionNameLength} characters.");
                }
            }
            op.SectionName = trimmedSecName;

            if (op.ApplySectionAction && op.SectionAction == AiAction.DELETE && op.Tasks.Any(t => t.TaskAction == AiAction.CREATE))
            {
                throw new ArgumentException("Cannot create tasks inside a section marked for deletion.");
            }

            foreach (var taskOp in op.Tasks)
            {
                var trimmedTitle = (taskOp.Title ?? string.Empty).Trim();
                if (taskOp.TaskAction is AiAction.CREATE or AiAction.EDIT)
                {
                    if (string.IsNullOrWhiteSpace(trimmedTitle) || trimmedTitle.Length > MaxTaskTitleLength)
                    {
                        throw new ArgumentException($"Task title must be between 1 and {MaxTaskTitleLength} characters.");
                    }
                }
                taskOp.Title = trimmedTitle;
            }
        }

        var result = await taskRepository.ApplyAiBatchAsync(projectId, userId, operations);
        await notificationService.NotifyBoardChanged(projectId);
        return result;
    }

    public static string StripMarkdownFences(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var s = raw.Trim();
        if (s.StartsWith("```"))
        {
            int firstNewline = s.IndexOf('\n');
            s = firstNewline >= 0 ? s[(firstNewline + 1)..] : s.TrimStart('`');
            if (s.EndsWith("```"))
            {
                s = s[..^3];
            }
        }
        return s.Trim();
    }
}
