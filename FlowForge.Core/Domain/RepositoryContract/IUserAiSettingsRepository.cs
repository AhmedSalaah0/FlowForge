using FlowForge.Core.Domain.Entities;

namespace FlowForge.Core.Domain.RepositoryContract;

public interface IUserAiSettingsRepository
{
    Task<UserAiSettings?> GetByUserIdAsync(Guid userId, CancellationToken ct = default);
    Task UpsertAsync(UserAiSettings settings, CancellationToken ct = default);
    Task DeleteAsync(Guid userId, CancellationToken ct = default);
}
