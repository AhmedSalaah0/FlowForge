using FlowForge.Core.Domain.Entities;
using FlowForge.Core.DTO;
using FlowForge.Core.Enums;
using Microsoft.EntityFrameworkCore.Storage;

namespace FlowForge.Core.Domain.RepositoryContract;

public interface ITaskRepository
{
    Task<ProjectTask> CreateTask(ProjectTask task);
    Task<List<ProjectSection>> GetTasks(Guid userId ,Guid ProjectId);
    Task<TaskBoardViewModel?> GetProjectBoardAsync(Guid projectId);
    Task<List<ProjectTask>> GetTasksForSection(Guid sectionId, int skip, int take);
    Task<ProjectTask?> GetTaskById(Guid? ProjectId, Guid? taskId, bool track = true);
    Task<ProjectTask?> UpdateTask(ProjectTask task);
    Task<bool> UpdateTaskSchedule(ProjectTask task);
    Task<bool> DeleteTask(ProjectTask task);
    Task<bool> UpdateTaskStatus(Guid projectId, Guid taskId, ProjectTaskStatus status);
    Task<bool> MoveTask(ProjectTask task, Guid NewSectionId);
    Task<ProjectTask> AssignTask(ProjectTask task, Guid? MemberId);
    Task<decimal?> GetMaxTaskOrderInSectionAsync(Guid projectId, Guid sectionId);
    Task<List<ProjectTask>> GetSectionTasksOrderedAsync(Guid projectId, Guid sectionId);
    Task<AiApplyResult> ApplyAiBatchAsync(Guid projectId, Guid userId, List<AiSectionOperationDto> operations, CancellationToken ct = default);
    void UpdateTaskOrder(ProjectTask task);

    Task SaveChangesAsync();
    Task<IDbContextTransaction> BeginTransactionAsync();
}