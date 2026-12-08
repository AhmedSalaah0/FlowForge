using FlowForge.Core.DTO;

namespace FlowForge.Core.ServiceContracts;

public interface IUserAiSettingsService
{
    Task<UserAiSettingsResponse> GetSettingsAsync(Guid userId, CancellationToken ct = default);
    Task<UserAiSettingsResponse> SaveSettingsAsync(Guid userId, UpdateUserAiSettingsRequest request, CancellationToken ct = default);
    Task<UserAiSettingsResponse> ResetToDefaultAsync(Guid userId, CancellationToken ct = default);
    Task<ResolvedAiCredentialsResult> ResolveCredentialsAsync(Guid userId, CancellationToken ct = default);
    Task<ResolvedAiCredentialsResult> BuildCandidateCredentialsAsync(Guid userId, UpdateUserAiSettingsRequest request, CancellationToken ct = default);
    Task<ResolvedAiCredentialsResult> BuildModelDiscoveryCredentialsAsync(Guid userId, FetchAiModelsRequest request, CancellationToken ct = default);
}
