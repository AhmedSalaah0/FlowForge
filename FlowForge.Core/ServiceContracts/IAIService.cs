using FlowForge.Core.DTO;

namespace FlowForge.Core.ServiceContracts;

public interface IAIService
{
    Task<AiPreviewResponse> PreviewAsync(
        Guid projectId,
        Guid userId,
        string prompt,
        IReadOnlyList<AiChatMessageDto>? history = null,
        CancellationToken ct = default);
    Task<AiPreviewResponse> PreviewStreamAsync(
        Guid projectId,
        Guid userId,
        string prompt,
        IReadOnlyList<AiChatMessageDto>? history,
        Func<AiStreamEventDto, Task> onEvent,
        CancellationToken ct = default);
    Task<AiApplyResult> ApplyAsync(Guid projectId, Guid userId, List<AiSectionOperationDto> operations, CancellationToken ct = default);
    Task<AiConnectionTestResult> TestConnectionAsync(Guid userId, UpdateUserAiSettingsRequest? overrideSettings = null, CancellationToken ct = default);
    Task<AiModelsFetchResult> FetchAvailableModelsAsync(Guid userId, FetchAiModelsRequest request, CancellationToken ct = default);
}
