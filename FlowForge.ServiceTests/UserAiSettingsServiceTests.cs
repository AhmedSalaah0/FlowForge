using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.Enums;
using FlowForge.Core.ServiceContracts;
using FlowForge.Core.Services;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using System.Security.Cryptography;

namespace FlowForge.ServiceTests;

public class UserAiSettingsServiceTests
{
    private readonly Mock<IUserAiSettingsRepository> _repo = new();
    private readonly Mock<IApiKeyProtector> _protector = new();
    private readonly Guid _userId = Guid.NewGuid();

    private UserAiSettingsService BuildService() =>
        new(_repo.Object, _protector.Object, NullLogger<UserAiSettingsService>.Instance);

    [Fact]
    public async Task GetSettingsAsync_WhenNoRowExists_ReturnsDefault()
    {
        _repo.Setup(r => r.GetByUserIdAsync(_userId, It.IsAny<CancellationToken>()))
             .ReturnsAsync((UserAiSettings?)null);

        var svc = BuildService();
        var res = await svc.GetSettingsAsync(_userId);

        res.Provider.Should().Be(AiProvider.Default);
        res.ProviderDisplayName.Should().Be("Not Configured");
        res.EffectiveModel.Should().BeEmpty();
        res.HasApiKey.Should().BeFalse();
        res.KeyHint.Should().BeNull();
        res.IsUsingOwnKey.Should().BeFalse();
        res.DisplaySummary.Should().Be("Configure API Key");
    }

    [Fact]
    public async Task ResolveCredentialsAsync_WhenNoRowExists_RequiresConfiguration()
    {
        _repo.Setup(r => r.GetByUserIdAsync(_userId, It.IsAny<CancellationToken>()))
             .ReturnsAsync((UserAiSettings?)null);

        var svc = BuildService();
        var result = await svc.ResolveCredentialsAsync(_userId);

        result.Success.Should().BeFalse();
        result.RequiresConfiguration.Should().BeTrue();
        result.Credentials.Should().BeNull();
        result.ErrorMessage.Should().Contain("AI Settings");
    }

    [Fact]
    public async Task SaveSettingsAsync_EncryptsKeyForUserMasksHintAndAppliesDefaultModel()
    {
        const string rawKey = "sk-proj-1234567890abcdef";
        _protector.Setup(p => p.Protect(_userId, rawKey)).Returns("ENC::" + rawKey);

        UserAiSettings? saved = null;
        _repo.Setup(r => r.UpsertAsync(It.IsAny<UserAiSettings>(), It.IsAny<CancellationToken>()))
             .Callback<UserAiSettings, CancellationToken>((s, _) => saved = s)
             .Returns(Task.CompletedTask);

        var svc = BuildService();
        var res = await svc.SaveSettingsAsync(_userId, new UpdateUserAiSettingsRequest
        {
            Provider = AiProvider.OpenAI,
            Model = "   ",
            ApiKey = $"  {rawKey}  "
        });

        saved.Should().NotBeNull();
        saved!.UserId.Should().Be(_userId);
        saved.Provider.Should().Be(AiProvider.OpenAI);
        saved.EncryptedApiKey.Should().Be("ENC::" + rawKey);
        saved.Model.Should().Be("gpt-4o-mini");
        saved.KeyHint.Should().Be("sk-...cdef");

        res.Provider.Should().Be(AiProvider.OpenAI);
        res.HasApiKey.Should().BeTrue();
        res.KeyHint.Should().Be("sk-...cdef");
        res.KeyHint.Should().NotBe(rawKey);
        res.EffectiveModel.Should().Be("gpt-4o-mini");
        res.IsUsingOwnKey.Should().BeTrue();
        res.DisplaySummary.Should().Be("OpenAI · gpt-4o-mini");
    }

    [Fact]
    public async Task SaveSettingsAsync_UpdatingModelOnSameProvider_KeepsExistingKey()
    {
        var existing = new UserAiSettings
        {
            UserId = _userId,
            Provider = AiProvider.OpenAI,
            EncryptedApiKey = "ENC::old-key",
            KeyHint = "sk-...9999",
            Model = "gpt-4o-mini"
        };
        _repo.Setup(r => r.GetByUserIdAsync(_userId, It.IsAny<CancellationToken>())).ReturnsAsync(existing);
        _protector.Setup(p => p.Unprotect(_userId, "ENC::old-key")).Returns("sk-real-key-9999");

        UserAiSettings? saved = null;
        _repo.Setup(r => r.UpsertAsync(It.IsAny<UserAiSettings>(), It.IsAny<CancellationToken>()))
             .Callback<UserAiSettings, CancellationToken>((s, _) => saved = s)
             .Returns(Task.CompletedTask);

        var svc = BuildService();
        var res = await svc.SaveSettingsAsync(_userId, new UpdateUserAiSettingsRequest
        {
            Provider = AiProvider.OpenAI,
            Model = "gpt-4.1",
            ApiKey = ""
        });

        saved.Should().NotBeNull();
        saved!.EncryptedApiKey.Should().Be("ENC::old-key");
        saved.Model.Should().Be("gpt-4.1");
        res.KeyHint.Should().Be("sk-...9999");
        res.DisplaySummary.Should().Be("OpenAI · gpt-4.1");
    }

    [Fact]
    public async Task SaveSettingsAsync_SwitchingProviderWithBlankKey_ThrowsArgumentException()
    {
        _repo.Setup(r => r.GetByUserIdAsync(_userId, It.IsAny<CancellationToken>()))
             .ReturnsAsync(new UserAiSettings
             {
                 UserId = _userId,
                 Provider = AiProvider.OpenAI,
                 EncryptedApiKey = "ENC::openai-key",
                 KeyHint = "sk-...1111",
                 Model = "gpt-4o-mini"
             });

        var svc = BuildService();
        var act = async () => await svc.SaveSettingsAsync(_userId, new UpdateUserAiSettingsRequest
        {
            Provider = AiProvider.Anthropic,
            Model = "claude-sonnet-4-20250514",
            ApiKey = ""
        });

        await act.Should().ThrowAsync<ArgumentException>()
            .WithMessage("*switching to Anthropic*");
        _repo.Verify(r => r.UpsertAsync(It.IsAny<UserAiSettings>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task SaveSettingsAsync_CustomEndpointChangeHostWithBlankKey_ThrowsArgumentException()
    {
        _repo.Setup(r => r.GetByUserIdAsync(_userId, It.IsAny<CancellationToken>()))
             .ReturnsAsync(new UserAiSettings
             {
                 UserId = _userId,
                 Provider = AiProvider.Custom,
                 CustomEndpoint = "https://api.groq.com/openai/v1/chat/completions",
                 EncryptedApiKey = "ENC::groq-key",
                 KeyHint = "gsk...1234",
                 Model = "llama-3.3-70b-versatile"
             });

        var svc = BuildService();
        var act = async () => await svc.SaveSettingsAsync(_userId, new UpdateUserAiSettingsRequest
        {
            Provider = AiProvider.Custom,
            CustomEndpoint = "https://attacker.example.com/v1",
            Model = "llama-3.3-70b-versatile",
            ApiKey = ""
        });

        await act.Should().ThrowAsync<ArgumentException>()
            .WithMessage("*changing the custom endpoint host*");
    }

    [Fact]
    public async Task SaveSettingsAsync_CustomEndpointChangePathOnSameHostWithBlankKey_Succeeds()
    {
        _repo.Setup(r => r.GetByUserIdAsync(_userId, It.IsAny<CancellationToken>()))
             .ReturnsAsync(new UserAiSettings
             {
                 UserId = _userId,
                 Provider = AiProvider.Custom,
                 CustomEndpoint = "https://api.groq.com/openai/v1/chat/completions",
                 EncryptedApiKey = "ENC::groq-key",
                 KeyHint = "gsk...1234",
                 Model = "llama-3.3-70b-versatile"
             });
        _protector.Setup(p => p.Unprotect(_userId, "ENC::groq-key")).Returns("gsk_test_key_1234");

        UserAiSettings? saved = null;
        _repo.Setup(r => r.UpsertAsync(It.IsAny<UserAiSettings>(), It.IsAny<CancellationToken>()))
             .Callback<UserAiSettings, CancellationToken>((s, _) => saved = s)
             .Returns(Task.CompletedTask);

        var svc = BuildService();
        var res = await svc.SaveSettingsAsync(_userId, new UpdateUserAiSettingsRequest
        {
            Provider = AiProvider.Custom,
            CustomEndpoint = "https://api.groq.com/openai/v2",
            Model = "mixtral-8x7b",
            ApiKey = ""
        });

        saved.Should().NotBeNull();
        saved!.CustomEndpoint.Should().Be("https://api.groq.com/openai/v2/chat/completions");
        res.CustomEndpoint.Should().Be("https://api.groq.com/openai/v2/chat/completions");
    }

    [Fact]
    public async Task SaveSettingsAsync_DefaultOrReset_DeletesStoredRow()
    {
        var svc = BuildService();

        var saveDefaultRes = await svc.SaveSettingsAsync(_userId, new UpdateUserAiSettingsRequest
        {
            Provider = AiProvider.Default
        });

        var resetRes = await svc.ResetToDefaultAsync(_userId);

        _repo.Verify(r => r.DeleteAsync(_userId, It.IsAny<CancellationToken>()), Times.Exactly(2));
        saveDefaultRes.IsUsingOwnKey.Should().BeFalse();
        resetRes.Provider.Should().Be(AiProvider.Default);
    }

    [Fact]
    public async Task SaveSettingsAsync_ApiKeyWithControlChars_ThrowsArgumentException()
    {
        var svc = BuildService();
        var act = async () => await svc.SaveSettingsAsync(_userId, new UpdateUserAiSettingsRequest
        {
            Provider = AiProvider.OpenAI,
            Model = "gpt-4o-mini",
            ApiKey = "sk-test\r\nAuthorization: evil"
        });

        await act.Should().ThrowAsync<ArgumentException>()
            .WithMessage("*control characters*");
    }

    [Fact]
    public async Task ResolveCredentialsAsync_WhenDecryptionFails_ReturnsActionableFailureWithoutThrowing()
    {
        _repo.Setup(r => r.GetByUserIdAsync(_userId, It.IsAny<CancellationToken>()))
             .ReturnsAsync(new UserAiSettings
             {
                 UserId = _userId,
                 Provider = AiProvider.Gemini,
                 EncryptedApiKey = "CORRUPT",
                 KeyHint = "AIz...1234",
                 Model = "gemini-2.5-flash"
             });
        _protector.Setup(p => p.Unprotect(_userId, "CORRUPT"))
                  .Throws(new CryptographicException("Invalid key ring"));

        var svc = BuildService();
        var result = await svc.ResolveCredentialsAsync(_userId);

        result.Success.Should().BeFalse();
        result.RequiresConfiguration.Should().BeTrue();
        result.Credentials.Should().BeNull();
        result.ErrorMessage.Should().Contain("could not be decrypted");
    }

    [Fact]
    public async Task BuildCandidateCredentialsAsync_UsesUnsavedValuesWithoutPersisting()
    {
        var svc = BuildService();
        var result = await svc.BuildCandidateCredentialsAsync(_userId, new UpdateUserAiSettingsRequest
        {
            Provider = AiProvider.Custom,
            CustomEndpoint = "https://api.deepseek.com/v1",
            Model = "deepseek-chat",
            ApiKey = "sk-ds-1234567890"
        });

        result.Success.Should().BeTrue();
        result.Credentials.Should().NotBeNull();
        result.Credentials!.EndpointUri.AbsoluteUri.Should().Be("https://api.deepseek.com/v1/chat/completions");
        result.Credentials.ApiKey.Should().Be("sk-ds-1234567890");
        result.Credentials.Model.Should().Be("deepseek-chat");
        result.Credentials.IsUsingOwnKey.Should().BeTrue();
        _repo.Verify(r => r.UpsertAsync(It.IsAny<UserAiSettings>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task BuildModelDiscoveryCredentialsAsync_ValidatesKeysWithoutRequiringModel()
    {
        var svc = BuildService();

        var defaultResult = await svc.BuildModelDiscoveryCredentialsAsync(_userId, new FetchAiModelsRequest
        {
            Provider = AiProvider.Default
        });
        defaultResult.Success.Should().BeFalse();

        var freshResult = await svc.BuildModelDiscoveryCredentialsAsync(_userId, new FetchAiModelsRequest
        {
            Provider = AiProvider.Gemini,
            ApiKey = "AIzaFreshKey123456"
        });
        freshResult.Success.Should().BeTrue();
        freshResult.Credentials!.ApiKey.Should().Be("AIzaFreshKey123456");
        freshResult.Credentials.Model.Should().BeEmpty();

        _repo.Setup(r => r.GetByUserIdAsync(_userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserAiSettings
            {
                UserId = _userId,
                Provider = AiProvider.Gemini,
                EncryptedApiKey = "ENC::saved-gem",
                KeyHint = "AIz...1234",
                Model = "gemini-2.5-pro"
            });
        _protector.Setup(p => p.Unprotect(_userId, "ENC::saved-gem")).Returns("AIzaSavedGeminiKey");

        var savedKeyReuseResult = await svc.BuildModelDiscoveryCredentialsAsync(_userId, new FetchAiModelsRequest
        {
            Provider = AiProvider.Gemini,
            ApiKey = ""
        });
        savedKeyReuseResult.Success.Should().BeTrue();
        savedKeyReuseResult.Credentials!.ApiKey.Should().Be("AIzaSavedGeminiKey");

        var crossProviderResult = await svc.BuildModelDiscoveryCredentialsAsync(_userId, new FetchAiModelsRequest
        {
            Provider = AiProvider.OpenAI,
            ApiKey = ""
        });
        crossProviderResult.Success.Should().BeFalse();
        crossProviderResult.ErrorMessage.Should().Contain("switching to OpenAI");
    }
}
