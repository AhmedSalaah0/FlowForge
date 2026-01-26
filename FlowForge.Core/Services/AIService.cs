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

        public AIService(HttpClient httpClient, IConfiguration configuration, ISectionService sectionService, ITaskService taskService)
        {
            _httpClient = httpClient;
            _configuration = configuration;
            _sectionService = sectionService;
            _taskService = taskService;
        }

        public async Task<AIResponse> ProcessPrompt(Guid projectId, Guid userId, string prompt)
        {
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
            var requestBody = new
            {
                model = "Your_model",
                messages = new[]
                {
                    new
                    {
                        role = "system",
                        content = $$"""
                        System Prompt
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
            _httpClient.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", apiKey);
            _httpClient.DefaultRequestHeaders.Add("HTTP-Referer", "https://flowforge.com");
            _httpClient.DefaultRequestHeaders.Add("X-Title", "FlowForge");

            try
            {
                var response = await _httpClient.PostAsync("https://openrouter.ai/api/v1/chat/completions", jsonContent);
                    response.EnsureSuccessStatusCode();

                var responseString = await response.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(responseString);
                var content = doc.RootElement.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString();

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
                    await _sectionService.DeleteSection(userId, sectionId.Value);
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
                        await _taskService.UpdateTask(new TaskUpdateRequest
                        {
                            TaskId = taskId.Value,
                            Title = taskData.Title,
                            Description = taskData.Description,
                            Status = Enum.Parse<ProjectTaskStatus>(taskData.Status, true),
                        });
                    }

                    else if (taskData.TaskAction == AiAction.DELETE && taskId.HasValue)
                    {
                        await _taskService.DeleteTask(userId, projectId, taskId.Value);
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

