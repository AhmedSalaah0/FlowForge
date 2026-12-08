using FlowForge.Core.Enums;

namespace FlowForge.Core.DTO;

public sealed class UserAiSettingsResponse
{
    public AiProvider Provider { get; init; } = AiProvider.Default;
    public string ProviderDisplayName { get; init; } = "Not Configured";
    public string? Model { get; init; }
    public string EffectiveModel { get; init; } = string.Empty;
    public string? CustomEndpoint { get; init; }
    public bool HasApiKey { get; init; }
    public string? KeyHint { get; init; }
    public bool IsUsingOwnKey { get; init; }
    public string DisplaySummary { get; init; } = "Configure API Key";
    public DateTime? UpdatedAtUtc { get; init; }
}

public sealed class UpdateUserAiSettingsRequest
{
    public AiProvider Provider { get; set; } = AiProvider.Default;
    public string? Model { get; set; }
    public string? CustomEndpoint { get; set; }
    public string? ApiKey { get; set; }
    public bool ClearApiKey { get; set; }
}

public sealed class AiConnectionTestResult
{
    public bool Success { get; init; }
    public string Message { get; init; } = string.Empty;
    public string? ModelUsed { get; init; }
    public long? LatencyMs { get; init; }
}

public sealed class FetchAiModelsRequest
{
    public AiProvider Provider { get; set; } = AiProvider.Default;
    public string? CustomEndpoint { get; set; }
    public string? ApiKey { get; set; }
}

public sealed class AiModelOptionDto
{
    public string Id { get; init; } = string.Empty;
    public string DisplayName { get; init; } = string.Empty;
}

public sealed class AiModelsFetchResult
{
    public bool Success { get; init; }
    public string Message { get; init; } = string.Empty;
    public List<AiModelOptionDto> Models { get; init; } = [];
    public bool ManualEntryFallback { get; init; }
}

public sealed class ResolvedAiCredentials
{
    public AiProvider Provider { get; init; }
    public string ProviderDisplayName { get; init; } = string.Empty;
    public Uri EndpointUri { get; init; } = null!;
    public string Model { get; init; } = string.Empty;
    public string ApiKey { get; init; } = string.Empty;
    public bool IsUsingOwnKey { get; init; }
}

public sealed class ResolvedAiCredentialsResult
{
    public bool Success { get; init; }
    public bool RequiresConfiguration { get; init; }
    public string? ErrorMessage { get; init; }
    public ResolvedAiCredentials? Credentials { get; init; }

    public static ResolvedAiCredentialsResult Ok(ResolvedAiCredentials credentials) =>
        new() { Success = true, Credentials = credentials };

    public static ResolvedAiCredentialsResult Fail(string errorMessage, bool requiresConfiguration = false) =>
        new() { Success = false, ErrorMessage = errorMessage, RequiresConfiguration = requiresConfiguration };
}
