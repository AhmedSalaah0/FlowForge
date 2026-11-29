using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.ServiceContracts;
using FlowForge.Core.Services;

public class ReorderTaskService : IReorderTaskService
{
    private readonly ITaskRepository _taskRepository;
    private readonly ISectionRepository _sectionRepository;
    private readonly IProjectService _projectService;
    private const decimal Step = 1024m;
    private const decimal MinGap = 0.10m;

    public ReorderTaskService(
        ITaskRepository taskRepository,
        ISectionRepository sectionRepository,
        IProjectService projectService)
    {
        _taskRepository = taskRepository;
        _sectionRepository = sectionRepository;
        _projectService = projectService;
    }

    public async Task<bool> ReorderTask(ReorderRequest reorderRequest, Guid userId)
    {
        if (reorderRequest == null) throw new ArgumentNullException(nameof(reorderRequest));
        if (reorderRequest.ProjectId == Guid.Empty || reorderRequest.SectionId == Guid.Empty || reorderRequest.TaskId == Guid.Empty)
            throw new ArgumentException("Invalid project, section, or task id.");

        var project = await _projectService.GetProjectById(userId, reorderRequest.ProjectId);
        ProjectAccessGuard.RequireManager(project, userId);

        var targetSection = await _sectionRepository.GetProjectSectionById(reorderRequest.SectionId);
        if (targetSection == null || targetSection.ProjectId != reorderRequest.ProjectId)
            throw new ArgumentException("Target section does not belong to the specified project.");

        using var transaction = await _taskRepository.BeginTransactionAsync();

        var task = await _taskRepository.GetTaskById(reorderRequest.ProjectId, reorderRequest.TaskId)
                   ?? throw new KeyNotFoundException("Task not found");

        var prevId = reorderRequest.PrevTaskId.HasValue && reorderRequest.PrevTaskId.Value != Guid.Empty
            ? reorderRequest.PrevTaskId.Value
            : (Guid?)null;
        var nextId = reorderRequest.NextTaskId.HasValue && reorderRequest.NextTaskId.Value != Guid.Empty
            ? reorderRequest.NextTaskId.Value
            : (Guid?)null;

        if (prevId == reorderRequest.TaskId || nextId == reorderRequest.TaskId || (prevId.HasValue && prevId == nextId))
            throw new ArgumentException("Invalid neighbor task references.");

        var prev = prevId.HasValue
            ? await _taskRepository.GetTaskById(reorderRequest.ProjectId, prevId.Value, false)
            : null;
        var next = nextId.HasValue
            ? await _taskRepository.GetTaskById(reorderRequest.ProjectId, nextId.Value, false)
            : null;

        if (prevId.HasValue && (prev == null || prev.SectionId != reorderRequest.SectionId))
            throw new ArgumentException("PrevTaskId does not belong to the target section.");
        if (nextId.HasValue && (next == null || next.SectionId != reorderRequest.SectionId))
            throw new ArgumentException("NextTaskId does not belong to the target section.");

        if (prev != null && next != null && prev.Order.HasValue && next.Order.HasValue && prev.Order.Value > next.Order.Value)
            throw new ArgumentException("PrevTaskId must precede NextTaskId.");

        var targetTasks = await _taskRepository.GetSectionTasksOrderedAsync(reorderRequest.ProjectId, reorderRequest.SectionId);
        bool hasNullOrders = targetTasks.Any(t => t.TaskId != task.TaskId && !t.Order.HasValue);

        bool needsRebalance =
            hasNullOrders ||
            (prev != null && !prev.Order.HasValue) ||
            (next != null && !next.Order.HasValue) ||
            (prev != null && next != null && (next.Order!.Value - prev.Order!.Value) < MinGap);

        if (needsRebalance)
        {
            await ReBalanceSectionTasks(reorderRequest.ProjectId, reorderRequest.SectionId);
            prev = prevId.HasValue ? await _taskRepository.GetTaskById(reorderRequest.ProjectId, prevId.Value, false) : null;
            next = nextId.HasValue ? await _taskRepository.GetTaskById(reorderRequest.ProjectId, nextId.Value, false) : null;
        }

        if (prev != null && next != null && prev.Order!.Value > next.Order!.Value)
            throw new ArgumentException("PrevTaskId must precede NextTaskId.");

        decimal newOrder;
        if (prev != null && next != null)
        {
            newOrder = Math.Round((prev.Order!.Value + next.Order!.Value) / 2m, 2, MidpointRounding.AwayFromZero);
        }
        else if (prev != null)
        {
            newOrder = prev.Order!.Value + Step;
        }
        else if (next != null)
        {
            newOrder = next.Order!.Value - Step;
        }
        else
        {
            var maxOrder = await _taskRepository.GetMaxTaskOrderInSectionAsync(reorderRequest.ProjectId, reorderRequest.SectionId);
            newOrder = (maxOrder ?? 0m) + Step;
        }

        task.SectionId = reorderRequest.SectionId;
        task.Order = newOrder;
        await _taskRepository.SaveChangesAsync();

        await transaction.CommitAsync();
        return true;
    }

    public async Task ReBalanceSectionTasks(Guid projectId, Guid? sectionId)
    {
        if (!sectionId.HasValue || sectionId.Value == Guid.Empty)
        {
            return;
        }

        var tasks = await _taskRepository.GetSectionTasksOrderedAsync(projectId, sectionId.Value);
        decimal order = Step;
        foreach (var task in tasks)
        {
            task.Order = order;
            order += Step;
            _taskRepository.UpdateTaskOrder(task);
        }

        await _taskRepository.SaveChangesAsync();
    }
}
