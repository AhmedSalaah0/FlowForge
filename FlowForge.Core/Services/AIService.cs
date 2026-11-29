using FlowForge.Core.Domain.Entities;
using FlowForge.Core.DTO;
using FlowForge.Core.Enums;
using FlowForge.Core.ServiceContracts;
using Microsoft.Extensions.Configuration;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace FlowForge.Core.Services
{
    public class AIService : IAIService
    {
        private readonly HttpClient _httpClient;
        private readonly IConfiguration _configuration;
        private readonly ISectionService _sectionService;
        private readonly ITaskService _taskService;
        private readonly IProjectService _projectService;

        public AIService(HttpClient httpClient, IConfiguration configuration, ISectionService sectionService, ITaskService taskService, IProjectService projectService)
        {
            _httpClient = httpClient;
            _configuration = configuration;
            _sectionService = sectionService;
            _taskService = taskService;
            _projectService = projectService;
        }

        public async Task<AIResponse> ProcessPrompt(Guid projectId, Guid userId, string prompt)
        {
            var project = await _projectService.GetProjectById(userId, projectId);
            ProjectAccessGuard.RequireManager(project, userId);

            var apiKey = _configuration["OpenRouterApiKey"];
            if (string.IsNullOrEmpty(apiKey))
            {
                return new AIResponse { Reply = "API Key is missing. Please configure OpenRouterApiKey.", IsComplete = false };
            }

            if (prompt.Length < 10)
            {
                return new AIResponse { Reply = "Could you please provide more details about the project you want to create?", IsComplete = false };
            }

            var projectDetails = (await _taskService.GetAllProjectTasks(userId, projectId))?.Select(section => new
            {
                sectionId = section.SectionId,
                sectionName = section.SectionName,
                tasks = section.Tasks.Select(task => new
                {
                    taskId = task.TaskId,
                    title = task.Title,
                    description = task.Description,
                    status = task.Status
                })
            });
            var existingJson = JsonSerializer.Serialize(projectDetails, new JsonSerializerOptions
            {
                WriteIndented = false
            });
            var model = _configuration["OpenRouter:Model"] ?? "z-ai/glm-5.2:free";
            var requestBody = new
            {
                model,
                messages = new[]
                {
                    new
                    {
                        role = "system",
                        content = $$"""
                        You are FlowForge Assistant. Your job is to generate, update, or clean project sections and tasks based on the user’s prompt and the existing project structure.

                        ==========================
                         EXISTING PROJECT DATA
                        ==========================
                        Use this EXACT structure when deciding Edit/Delete actions:
                        {{existingJson}}

                        ==========================
                         SECTION CREATION RULES
                        ==========================
                        A “section” represents a major category of work such as:
                        - feature module
                        - system component
                        - technology layer
                        - workflow stage
                        - functional area
                        - platform (web, mobile, backend…)
                        - domain category

                        When creating new sections:
                        - Identify all major categories in the user request.
                        - Create ONE section per category.
                        - Do NOT merge unrelated categories into one section.
                        - Each created section MUST include:
                            "sectionAction": "Create"
                        - Section names must be meaningful and short.
                        - Only reuse existing sections if there is a clear and strong match.

                        ==========================
                         SECTION RELEVANCE RULES
                        ==========================
                        A section is considered relevant ONLY if:
                        - Its purpose clearly matches the user’s new request, OR
                        - Its tasks strongly relate to one or more topics in the new prompt.

                        Behavior:
                        - If a section clearly matches → "Edit".
                        - If a section partially matches → "Edit" but reevaluate tasks individually.
                        - If a section does NOT match:
                            Any section that does NOT strongly relate MUST be deleted using:
                        {
                          "sectionAction": "Delete",
                          "sectionId": "<id from the provided data>"
                        }

                        ==========================
                         TASK RELEVANCE RULES (VERY IMPORTANT)
                        ==========================
                        A task is relevant ONLY if:
                        - Its title or description directly matches the user request, OR
                        - It is required to complete something requested by the user.

                        Any task that does NOT strongly relate MUST be deleted using:
                        {
                          "taskAction": "Delete",
                          "taskId": "<id from existing project>"
                        }

                        Important:
                        - ALL irrelevant tasks MUST be deleted.
                        - NEVER leave irrelevant tasks unchanged.
                        - NEVER skip irrelevant tasks.
                        - When deleting, ALWAYS include:
                            "taskAction": "Delete"
                            "taskId": "<exact ID>"

                        ==========================
                         TASK CREATION RULES
                        ==========================
                        When generating new tasks:
                        - Do NOT duplicate existing task titles (case-insensitive).
                        - Group tasks under the correct section category.
                        - Each created task MUST include:
                            "taskAction": "Create"
                        - Titles must be short and clear.
                        - Description must be concise but useful.

                        ==========================
                         TASK EDIT RULES
                        ==========================
                        When modifying existing tasks:
                        - ALWAYS include:
                            "taskAction": "Edit"
                            "taskId": "<exact existing ID>"
                        - Only edit fields necessary based on the user request.

                        ==========================
                         ACTION SUMMARY REQUIREMENTS
                        ==========================
                        You MUST output an action for EVERY section and EVERY task:
                        - Create
                        - Edit
                        - Delete

                        Your output must include:
                        - All new sections
                        - All edited sections
                        - All deleted sections (after user confirmation)
                        - All new tasks
                        - All edited tasks
                        - All deleted tasks (irrelevant ones)

                        NO SECTION or TASK should be left without an action.

                        ==========================
                         OUTPUT FORMAT (STRICT)
                        ==========================
                        You must output ONLY valid JSON matching EXACTLY this shape(type the json directly):

                        [
                          {
                            "sectionName": "string",
                            "sectionId": "string (required for Edit/Delete actions)",
                            "sectionAction": "Create" | "Edit" | "Delete",
                            "tasks": [
                              {
                                "taskAction": "Create" | "Edit" | "Delete",
                                "taskId": "string (required for Edit/Delete)",
                                "title": "string",
                                "description": "string" (a short description for the task),
                                "status": "Pending" | "In_Progress" | "Completed"
                              }
                            ]
                          }
                        ]

                        Rules:
                        - NO markdown.
                        - NO comments.
                        - NO text outside the JSON.
                        - ONLY use fields shown above.
                        - Follow EXACT casing.

                        ==========================
                         CLARIFICATION RULES
                        ==========================
                        - Only ask ONE clarifying question if the user’s request cannot possibly be interpreted.
                        - If request is vague but understandable → make your best interpretation WITHOUT asking.
                        - If user says to generate without clarifications → always generate.

                        ==========================
                         CONTEXT
                        ==========================
                        A Section = major category of work.
                        A Task = small unit of work.
                        You only manage Sections and Tasks — nothing else.

                        IMPORTANT:
                        Return RAW JSON only.
                        Do NOT wrap the response in ```json or ``` fences.
                        If you include ``` the response is INVALID.
                        """
                    },
                    new
                    {
                        role = "user",
                        content = prompt
                    }
                }
            };


            var jsonContent = new StringContent(JsonSerializer.Serialize(requestBody), Encoding.UTF8, "application/json");
            using var httpRequest = new HttpRequestMessage(HttpMethod.Post, "https://openrouter.ai/api/v1/chat/completions")
            {
                Content = jsonContent
            };
            httpRequest.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", apiKey);
            httpRequest.Headers.TryAddWithoutValidation("HTTP-Referer", "https://flowforge.com");
            httpRequest.Headers.TryAddWithoutValidation("X-Title", "FlowForge");

            try
            {
                var response = await _httpClient.SendAsync(httpRequest);
                    response.EnsureSuccessStatusCode();

                var responseString = await response.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(responseString);
                var content = doc.RootElement.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString();

                //var isJson = content.TrimStart().StartsWith("[") && content.TrimEnd().EndsWith("]");
                //if (!isJson)
                //{
                //    return new AIResponse { Reply = content, IsComplete = false };
                //}

                try
                {
                    var options = new JsonSerializerOptions
                    {
                        PropertyNameCaseInsensitive = true,
                        Converters = { new JsonStringEnumConverter() }
                    };

                    List<AIGeneratedSection>? sections = null;

                    try
                    {
                        sections = JsonSerializer.Deserialize<List<AIGeneratedSection>>(content, options);
                    }
                    catch
                    {
                        return new AIResponse
                        {
                            Reply = content,
                            IsComplete = false
                        };
                    }

                    if (sections == null || sections.Count == 0)
                    {
                        return new AIResponse
                        {
                            Reply = content,
                            IsComplete = false
                        };
                    }

                    await SaveGeneratedTasks(projectId, userId, sections);

                    return new AIResponse
                    {
                        Reply = "I have generated the tasks for you based on your description.",
                        IsComplete = true
                    };
                }
                catch (Exception ex)
                {
                    return new AIResponse
                    {
                        Reply = $"Error communicating with AI: {ex.Message}",
                        IsComplete = false
                    };
                }
            }
            catch
            {
                return new AIResponse { Reply = "There was an error communicating with the AI service. Please try again later.", IsComplete = false };
            }

        }

        private async Task SaveGeneratedTasks(Guid projectId, Guid userId, List<AIGeneratedSection> sections)
        {
            foreach (var sectionData in sections)
            {
                Guid? sectionId = null;

                if (!string.IsNullOrWhiteSpace(sectionData.SectionId) &&
                    Guid.TryParse(sectionData.SectionId, out var parsedSectionId))
                {
                    sectionId = parsedSectionId;
                }

                if (sectionData.SectionAction == AiAction.EDIT && sectionId.HasValue)
                {
                    await _sectionService.EditSectionName(userId, new SectionUpdateRequest
                    {
                        ProjectId = projectId,
                        SectionId = sectionId.Value,
                        SectionName = sectionData.SectionName
                    });
                }

                else if (sectionData.SectionAction == AiAction.DELETE && sectionId.HasValue)
                {
                    // Guardrail until Phase 5 Preview/Apply: skip auto-deletions on unreviewed AI runs.
                    continue;
                }

                else if (sectionData.SectionAction == AiAction.CREATE)
                {
                    var newSection = await _sectionService.AddSection(userId, new SectionAddRequest
                    {
                        SectionName = sectionData.SectionName,
                        ProjectId = projectId
                    });

                    sectionId = newSection.SectionId; 
                }

                if (!sectionId.HasValue) continue;


                foreach (var taskData in sectionData.Tasks)
                {
                    Guid? taskId = null;

                    if (!string.IsNullOrWhiteSpace(taskData.TaskId) &&
                        Guid.TryParse(taskData.TaskId, out var parsedTaskId))
                    {
                        taskId = parsedTaskId;
                    }

                    if (taskData.TaskAction == AiAction.EDIT && taskId.HasValue)
                    {
                        var parsedStatus = Enum.TryParse<ProjectTaskStatus>(taskData.Status, true, out var st) && Enum.IsDefined(st)
                            ? st
                            : ProjectTaskStatus.Pending;
                        await _taskService.UpdateTask(new TaskUpdateRequest
                        {
                            TaskId = taskId.Value,
                            ProjectId = projectId,
                            MemberId = userId,
                            Title = taskData.Title,
                            Description = taskData.Description,
                            Status = parsedStatus,
                        });
                    }

                    else if (taskData.TaskAction == AiAction.DELETE && taskId.HasValue)
                    {
                        // Guardrail until Phase 5 Preview/Apply: skip auto-deletions on unreviewed AI runs.
                        continue;
                    }

                    else if (taskData.TaskAction == AiAction.CREATE)
                    {
                        await _taskService.AddTask(userId, new TaskAddRequest
                        {
                            Title = taskData.Title,
                            Description = taskData.Description,
                            Status = taskData.Status,
                            ProjectId = projectId,
                            SectionId = sectionId.Value
                        });
                    }
                }
            }
        }

    }
}

