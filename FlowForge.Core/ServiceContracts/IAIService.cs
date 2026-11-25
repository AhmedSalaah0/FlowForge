using FlowForge.Core.DTO;

namespace FlowForge.Core.ServiceContracts;

public interface IAIService
{
    Task<AiPreviewResponse> PreviewAsync(Guid projectId, Guid userId, string prompt, CancellationToken ct = default);
    Task<AiApplyResult> ApplyAsync(Guid projectId, Guid userId, List<AiSectionOperationDto> operations, CancellationToken ct = default);
}
