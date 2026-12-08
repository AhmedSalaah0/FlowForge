using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.Enums;
using FlowForge.Core.ServiceContracts;
using Microsoft.Extensions.Logging;
using System.Security.Cryptography;

namespace FlowForge.Core.Services;

public sealed class UserAiSettingsService(
    IUserAiSettingsRepository repository,
    IApiKeyProtector apiKeyProtector,
    ILogger<UserAiSettingsService> logger) : IUserAiSettingsService
{
    private const int MaxModelLength = 200;
    private const int MaxApiKeyLength = 1000;

    private static readonly Uri OpenRouterUri = new("https://openrouter.ai/api/v1/chat/completions");
    private static readonly Uri OpenAiUri = new("https://api.openai.com/v1/chat/completions");
    private static readonly Uri GeminiUri = new("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
    private static readonly Uri AnthropicUri = new("https://api.anthropic.com/v1/messages");

    public async Task<UserAiSettingsResponse> GetSettingsAsync(Guid userId, CancellationToken ct = default)
    {
        var existing = await repository.GetByUserIdAsync(userId, ct);
        return BuildResponse(existing);
    }

    public async Task<UserAiSettingsResponse> SaveSettingsAsync(
        Guid userId,
        UpdateUserAiSettingsRequest request,
        CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (!Enum.IsDefined(request.Provider))
        {
            throw new ArgumentException("Selected AI provider is not valid.");
        }

        if (request.Provider == AiProvider.Default)
        {
            await repository.DeleteAsync(userId, ct);
            return BuildResponse(null);
        }

        var validated = await ValidateAndPrepareNonDefaultAsync(
            userId,
            request,
            reEncryptOrProtect: true,
            ct);

        if (!validated.Success)
        {
            throw new ArgumentException(validated.ErrorMessage);
        }

        var entity = new UserAiSettings
        {
            UserId = userId,
            Provider = request.Provider,
            EncryptedApiKey = validated.EncryptedApiKey,
            KeyHint = validated.KeyHint,
            Model = validated.Model,
            CustomEndpoint = validated.CustomEndpoint,
            UpdatedAtUtc = DateTime.UtcNow
        };

        await repository.UpsertAsync(entity, ct);
        return BuildResponse(entity);
    }

    public async Task<UserAiSettingsResponse> ResetToDefaultAsync(Guid userId, CancellationToken ct = default)
    {
        await repository.DeleteAsync(userId, ct);
        return BuildResponse(null);
    }

    private const string UnconfiguredMessage =
        "No AI API key is configured yet. Add your own API key in AI Settings to use the AI Task Assistant.";

    public async Task<ResolvedAiCredentialsResult> ResolveCredentialsAsync(Guid userId, CancellationToken ct = default)
    {
        var existing = await repository.GetByUserIdAsync(userId, ct);
        if (existing == null || existing.Provider == AiProvider.Default)
        {
            return ResolvedAiCredentialsResult.Fail(UnconfiguredMessage, requiresConfiguration: true);
        }

        if (!Enum.IsDefined(existing.Provider))
        {
            return ResolvedAiCredentialsResult.Fail(
                "Saved AI provider configuration is invalid. Please update AI Settings.",
                requiresConfiguration: true);
        }

        Uri endpointUri;
        if (existing.Provider == AiProvider.Custom)
        {
            var endpointCheck = AiEndpointValidator.ValidateAndNormalizeCustomEndpoint(existing.CustomEndpoint);
            if (!endpointCheck.IsValid || endpointCheck.NormalizedUri == null)
            {
                return ResolvedAiCredentialsResult.Fail(
                    endpointCheck.ErrorMessage ?? "Saved custom AI endpoint is invalid. Please update AI Settings.",
                    requiresConfiguration: true);
            }
            endpointUri = endpointCheck.NormalizedUri;
        }
        else
        {
            endpointUri = GetPresetEndpointUri(existing.Provider);
        }

        if (string.IsNullOrWhiteSpace(existing.EncryptedApiKey))
        {
            return ResolvedAiCredentialsResult.Fail(
                $"No API key is saved for {GetProviderDisplayName(existing.Provider)}. Please add your key in AI Settings.",
                requiresConfiguration: true);
        }

        string decryptedKey;
        try
        {
            decryptedKey = apiKeyProtector.Unprotect(userId, existing.EncryptedApiKey);
        }
        catch (CryptographicException ex)
        {
            logger.LogWarning(
                ex,
                "Failed to decrypt saved AI API key for user {UserId} and provider {Provider}.",
                userId,
                existing.Provider);
            return ResolvedAiCredentialsResult.Fail(
                "Your saved API key could not be decrypted. Please re-enter it in AI Settings.",
                requiresConfiguration: true);
        }

        if (string.IsNullOrWhiteSpace(decryptedKey))
        {
            return ResolvedAiCredentialsResult.Fail(
                "Your saved API key is empty or invalid. Please re-enter it in AI Settings.",
                requiresConfiguration: true);
        }

        var model = string.IsNullOrWhiteSpace(existing.Model)
            ? GetPresetDefaultModel(existing.Provider)
            : existing.Model.Trim();

        if (string.IsNullOrWhiteSpace(model))
        {
            return ResolvedAiCredentialsResult.Fail(
                "No AI model is configured. Please choose or enter a model in AI Settings.",
                requiresConfiguration: true);
        }

        return ResolvedAiCredentialsResult.Ok(new ResolvedAiCredentials
        {
            Provider = existing.Provider,
            ProviderDisplayName = GetProviderDisplayName(existing.Provider),
            EndpointUri = endpointUri,
            Model = model,
            ApiKey = decryptedKey.Trim(),
            IsUsingOwnKey = true
        });
    }

    public async Task<ResolvedAiCredentialsResult> BuildCandidateCredentialsAsync(
        Guid userId,
        UpdateUserAiSettingsRequest request,
        CancellationToken ct = default)
    {
        if (request == null)
        {
            return ResolvedAiCredentialsResult.Fail("Invalid AI settings payload.");
        }

        if (!Enum.IsDefined(request.Provider))
        {
            return ResolvedAiCredentialsResult.Fail("Selected AI provider is not valid.");
        }

        if (request.Provider == AiProvider.Default)
        {
            return ResolvedAiCredentialsResult.Fail(
                "Select an AI provider and enter your API key first.",
                requiresConfiguration: true);
        }

        var validated = await ValidateAndPrepareNonDefaultAsync(
            userId,
            request,
            reEncryptOrProtect: false,
            ct);

        if (!validated.Success)
        {
            return ResolvedAiCredentialsResult.Fail(validated.ErrorMessage!);
        }

        return ResolvedAiCredentialsResult.Ok(new ResolvedAiCredentials
        {
            Provider = request.Provider,
            ProviderDisplayName = GetProviderDisplayName(request.Provider),
            EndpointUri = validated.EndpointUri!,
            Model = validated.Model!,
            ApiKey = validated.PlaintextApiKey!,
            IsUsingOwnKey = true
        });
    }

    public async Task<ResolvedAiCredentialsResult> BuildModelDiscoveryCredentialsAsync(
        Guid userId,
        FetchAiModelsRequest request,
        CancellationToken ct = default)
    {
        if (request == null)
        {
            return ResolvedAiCredentialsResult.Fail("Invalid model discovery request.");
        }

        if (!Enum.IsDefined(request.Provider))
        {
            return ResolvedAiCredentialsResult.Fail("Selected AI provider is not valid.");
        }

        if (request.Provider == AiProvider.Default)
        {
            return ResolvedAiCredentialsResult.Fail(
                "Select an AI provider and enter your API key to load available models.",
                requiresConfiguration: true);
        }

        var endpointCheck = ResolveNonDefaultEndpoint(request.Provider, request.CustomEndpoint);
        if (!endpointCheck.Success || endpointCheck.EndpointUri == null)
        {
            return ResolvedAiCredentialsResult.Fail(endpointCheck.ErrorMessage ?? "Invalid AI endpoint.");
        }

        var keyCheck = await ResolveNonDefaultApiKeyAsync(
            userId,
            request.Provider,
            endpointCheck.EndpointUri,
            request.ApiKey,
            clearApiKey: false,
            reEncryptOrProtect: false,
            ct);

        if (!keyCheck.Success || string.IsNullOrWhiteSpace(keyCheck.PlaintextApiKey))
        {
            return ResolvedAiCredentialsResult.Fail(keyCheck.ErrorMessage ?? "API key is required.", requiresConfiguration: true);
        }

        return ResolvedAiCredentialsResult.Ok(new ResolvedAiCredentials
        {
            Provider = request.Provider,
            ProviderDisplayName = GetProviderDisplayName(request.Provider),
            EndpointUri = endpointCheck.EndpointUri,
            Model = string.Empty,
            ApiKey = keyCheck.PlaintextApiKey,
            IsUsingOwnKey = true
        });
    }

    private sealed record ResolvedEndpointResult(
        bool Success,
        string? ErrorMessage,
        Uri? EndpointUri,
        string? CustomEndpoint);

    private sealed record ResolvedKeyResult(
        bool Success,
        string? ErrorMessage,
        string? PlaintextApiKey,
        string? EncryptedApiKey,
        string? KeyHint);

    private sealed record ValidatedNonDefaultSettings(
        bool Success,
        string? ErrorMessage,
        Uri? EndpointUri,
        string? CustomEndpoint,
        string? Model,
        string? PlaintextApiKey,
        string? EncryptedApiKey,
        string? KeyHint);

    private static ResolvedEndpointResult ResolveNonDefaultEndpoint(AiProvider provider, string? rawCustomEndpoint)
    {
        if (provider == AiProvider.Custom)
        {
            var endpointCheck = AiEndpointValidator.ValidateAndNormalizeCustomEndpoint(rawCustomEndpoint);
            if (!endpointCheck.IsValid || endpointCheck.NormalizedUri == null)
            {
                return new ResolvedEndpointResult(false, endpointCheck.ErrorMessage, null, null);
            }
            return new ResolvedEndpointResult(true, null, endpointCheck.NormalizedUri, endpointCheck.NormalizedUri.AbsoluteUri);
        }

        return new ResolvedEndpointResult(true, null, GetPresetEndpointUri(provider), null);
    }

    private async Task<ResolvedKeyResult> ResolveNonDefaultApiKeyAsync(
        Guid userId,
        AiProvider provider,
        Uri endpointUri,
        string? rawApiKey,
        bool clearApiKey,
        bool reEncryptOrProtect,
        CancellationToken ct)
    {
        var displayName = GetProviderDisplayName(provider);
        var trimmedKey = rawApiKey?.Trim();

        if (!string.IsNullOrEmpty(trimmedKey))
        {
            if (trimmedKey.Length > MaxApiKeyLength || ContainsControlChars(trimmedKey))
            {
                return new ResolvedKeyResult(
                    false,
                    $"API key must be {MaxApiKeyLength} characters or fewer and must not contain line breaks or control characters.",
                    null, null, null);
            }

            var keyHint = BuildKeyHint(trimmedKey);
            var encryptedKey = reEncryptOrProtect ? apiKeyProtector.Protect(userId, trimmedKey) : null;
            return new ResolvedKeyResult(true, null, trimmedKey, encryptedKey, keyHint);
        }

        if (clearApiKey)
        {
            return new ResolvedKeyResult(
                false,
                $"An API key is required for {displayName}.",
                null, null, null);
        }

        var existing = await repository.GetByUserIdAsync(userId, ct);
        if (existing == null || string.IsNullOrWhiteSpace(existing.EncryptedApiKey))
        {
            return new ResolvedKeyResult(false, $"Please enter an API key for {displayName}.", null, null, null);
        }

        if (existing.Provider != provider)
        {
            return new ResolvedKeyResult(false, $"Please enter an API key when switching to {displayName}.", null, null, null);
        }

        if (provider == AiProvider.Custom)
        {
            var existingEndpointCheck = AiEndpointValidator.ValidateAndNormalizeCustomEndpoint(existing.CustomEndpoint);
            if (!existingEndpointCheck.IsValid || existingEndpointCheck.NormalizedUri == null
                || !AiEndpointValidator.HasSameOrigin(existingEndpointCheck.NormalizedUri, endpointUri))
            {
                return new ResolvedKeyResult(
                    false,
                    "Please enter your API key when changing the custom endpoint host.",
                    null, null, null);
            }
        }

        string existingPlaintextKey;
        try
        {
            existingPlaintextKey = apiKeyProtector.Unprotect(userId, existing.EncryptedApiKey);
        }
        catch (CryptographicException ex)
        {
            logger.LogWarning(
                ex,
                "Failed to decrypt existing AI API key for user {UserId} and provider {Provider}.",
                userId,
                existing.Provider);
            return new ResolvedKeyResult(
                false,
                "Your saved API key could not be decrypted. Please re-enter it in AI Settings.",
                null, null, null);
        }

        if (string.IsNullOrWhiteSpace(existingPlaintextKey))
        {
            return new ResolvedKeyResult(false, $"Please enter an API key for {displayName}.", null, null, null);
        }

        var cleanExistingKey = existingPlaintextKey.Trim();
        return new ResolvedKeyResult(
            true,
            null,
            cleanExistingKey,
            existing.EncryptedApiKey,
            string.IsNullOrWhiteSpace(existing.KeyHint) ? BuildKeyHint(cleanExistingKey) : existing.KeyHint);
    }

    private async Task<ValidatedNonDefaultSettings> ValidateAndPrepareNonDefaultAsync(
        Guid userId,
        UpdateUserAiSettingsRequest request,
        bool reEncryptOrProtect,
        CancellationToken ct)
    {
        var model = request.Model?.Trim();
        if (string.IsNullOrWhiteSpace(model))
        {
            if (request.Provider == AiProvider.Custom)
            {
                return new ValidatedNonDefaultSettings(false, "Model name is required for a custom endpoint.", null, null, null, null, null, null);
            }
            model = GetPresetDefaultModel(request.Provider);
        }

        if (model.Length > MaxModelLength || ContainsControlChars(model))
        {
            return new ValidatedNonDefaultSettings(false, $"Model name must be {MaxModelLength} characters or fewer without control characters.", null, null, null, null, null, null);
        }

        var endpointCheck = ResolveNonDefaultEndpoint(request.Provider, request.CustomEndpoint);
        if (!endpointCheck.Success || endpointCheck.EndpointUri == null)
        {
            return new ValidatedNonDefaultSettings(false, endpointCheck.ErrorMessage, null, null, null, null, null, null);
        }

        var keyCheck = await ResolveNonDefaultApiKeyAsync(
            userId,
            request.Provider,
            endpointCheck.EndpointUri,
            request.ApiKey,
            request.ClearApiKey,
            reEncryptOrProtect,
            ct);

        if (!keyCheck.Success)
        {
            return new ValidatedNonDefaultSettings(false, keyCheck.ErrorMessage, null, null, null, null, null, null);
        }

        return new ValidatedNonDefaultSettings(
            true,
            null,
            endpointCheck.EndpointUri,
            endpointCheck.CustomEndpoint,
            model,
            keyCheck.PlaintextApiKey,
            keyCheck.EncryptedApiKey,
            keyCheck.KeyHint);
    }

    private UserAiSettingsResponse BuildResponse(UserAiSettings? entity)
    {
        var provider = entity != null && Enum.IsDefined(entity.Provider)
            ? entity.Provider
            : AiProvider.Default;

        if (provider == AiProvider.Default || entity == null)
        {
            return new UserAiSettingsResponse
            {
                Provider = AiProvider.Default,
                ProviderDisplayName = GetProviderDisplayName(AiProvider.Default),
                Model = null,
                EffectiveModel = string.Empty,
                CustomEndpoint = null,
                HasApiKey = false,
                KeyHint = null,
                IsUsingOwnKey = false,
                DisplaySummary = "Configure API Key",
                UpdatedAtUtc = null
            };
        }

        var displayName = GetProviderDisplayName(provider);
        var effectiveModel = string.IsNullOrWhiteSpace(entity.Model)
            ? GetPresetDefaultModel(provider)
            : entity.Model.Trim();
        var hasApiKey = !string.IsNullOrWhiteSpace(entity.EncryptedApiKey);

        return new UserAiSettingsResponse
        {
            Provider = provider,
            ProviderDisplayName = displayName,
            Model = entity.Model,
            EffectiveModel = effectiveModel,
            CustomEndpoint = provider == AiProvider.Custom ? entity.CustomEndpoint : null,
            HasApiKey = hasApiKey,
            KeyHint = hasApiKey ? entity.KeyHint : null,
            IsUsingOwnKey = hasApiKey,
            DisplaySummary = string.IsNullOrWhiteSpace(effectiveModel)
                ? displayName
                : $"{displayName} · {effectiveModel}",
            UpdatedAtUtc = entity.UpdatedAtUtc
        };
    }

    public static string BuildKeyHint(string apiKey)
    {
        if (string.IsNullOrEmpty(apiKey) || apiKey.Length <= 4)
        {
            return "••••••";
        }
        if (apiKey.Length <= 8)
        {
            return $"••••{apiKey[^2..]}";
        }
        if (apiKey.Length <= 12)
        {
            return $"••••{apiKey[^4..]}";
        }
        return $"{apiKey[..3]}...{apiKey[^4..]}";
    }

    public static string GetProviderDisplayName(AiProvider provider) => provider switch
    {
        AiProvider.Default => "Not Configured",
        AiProvider.OpenRouter => "OpenRouter",
        AiProvider.OpenAI => "OpenAI",
        AiProvider.Gemini => "Google Gemini",
        AiProvider.Anthropic => "Anthropic",
        AiProvider.Custom => "Custom Endpoint",
        _ => "Not Configured"
    };

    public static string GetPresetDefaultModel(AiProvider provider) => provider switch
    {
        AiProvider.OpenRouter => "openai/gpt-4o-mini",
        AiProvider.OpenAI => "gpt-4o-mini",
        AiProvider.Gemini => "gemini-2.5-flash",
        AiProvider.Anthropic => "claude-sonnet-4-20250514",
        _ => string.Empty
    };

    public static Uri GetPresetEndpointUri(AiProvider provider) => provider switch
    {
        AiProvider.Default => OpenRouterUri,
        AiProvider.OpenRouter => OpenRouterUri,
        AiProvider.OpenAI => OpenAiUri,
        AiProvider.Gemini => GeminiUri,
        AiProvider.Anthropic => AnthropicUri,
        _ => OpenRouterUri
    };

    private static bool ContainsControlChars(string value)
    {
        foreach (var ch in value)
        {
            if (char.IsControl(ch))
            {
                return true;
            }
        }
        return false;
    }
}
