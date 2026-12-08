using FlowForge.Core.Domain.IdentityEntities;
using FlowForge.Core.Enums;

namespace FlowForge.Core.Domain.Entities;

public class UserAiSettings
{
    public Guid UserId { get; set; }
    public AiProvider Provider { get; set; } = AiProvider.Default;
    public string? EncryptedApiKey { get; set; }
    public string? KeyHint { get; set; }
    public string? Model { get; set; }
    public string? CustomEndpoint { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;

    public ApplicationUser? User { get; set; }
}
