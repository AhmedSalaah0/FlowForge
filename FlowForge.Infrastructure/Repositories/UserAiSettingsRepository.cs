using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Infrastructure.DatabaseContext;
using Microsoft.EntityFrameworkCore;

namespace FlowForge.Infrastructure.Repositories;

public sealed class UserAiSettingsRepository(ApplicationDbContext context) : IUserAiSettingsRepository
{
    public async Task<UserAiSettings?> GetByUserIdAsync(Guid userId, CancellationToken ct = default)
    {
        return await context.UserAiSettings
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.UserId == userId, ct);
    }

    public async Task UpsertAsync(UserAiSettings settings, CancellationToken ct = default)
    {
        var existing = await context.UserAiSettings
            .FirstOrDefaultAsync(x => x.UserId == settings.UserId, ct);

        if (existing == null)
        {
            context.UserAiSettings.Add(settings);
        }
        else
        {
            existing.Provider = settings.Provider;
            existing.EncryptedApiKey = settings.EncryptedApiKey;
            existing.KeyHint = settings.KeyHint;
            existing.Model = settings.Model;
            existing.CustomEndpoint = settings.CustomEndpoint;
            existing.UpdatedAtUtc = settings.UpdatedAtUtc;
        }

        await context.SaveChangesAsync(ct);
    }

    public async Task DeleteAsync(Guid userId, CancellationToken ct = default)
    {
        var existing = await context.UserAiSettings
            .FirstOrDefaultAsync(x => x.UserId == userId, ct);

        if (existing != null)
        {
            context.UserAiSettings.Remove(existing);
            await context.SaveChangesAsync(ct);
        }
    }
}
