using FlowForge.Core.Services;
using FluentAssertions;
using System.Net;

namespace FlowForge.ServiceTests;

public class AiEndpointValidatorTests
{
    [Theory]
    [InlineData("https://api.groq.com/openai/v1", "https://api.groq.com/openai/v1/chat/completions")]
    [InlineData("https://api.groq.com/openai/v1/", "https://api.groq.com/openai/v1/chat/completions")]
    [InlineData("https://api.groq.com/openai/v1/chat/completions", "https://api.groq.com/openai/v1/chat/completions")]
    [InlineData("https://api.groq.com/openai/v1/chat/completions/", "https://api.groq.com/openai/v1/chat/completions")]
    [InlineData("https://proxy.example.com", "https://proxy.example.com/chat/completions")]
    [InlineData("https://proxy.example.com:8443/v1", "https://proxy.example.com:8443/v1/chat/completions")]
    [InlineData("https://example.openai.azure.com/openai/deployments/gpt4?api-version=2024-06-01",
                "https://example.openai.azure.com/openai/deployments/gpt4/chat/completions?api-version=2024-06-01")]
    public void ValidateAndNormalizeCustomEndpoint_ValidHttpsUrls_ReturnsNormalizedUri(string input, string expected)
    {
        var (isValid, normalizedUri, errorMessage) = AiEndpointValidator.ValidateAndNormalizeCustomEndpoint(input);

        isValid.Should().BeTrue();
        errorMessage.Should().BeNull();
        normalizedUri.Should().NotBeNull();
        normalizedUri!.AbsoluteUri.Should().Be(expected);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-a-url")]
    [InlineData("http://api.openai.com/v1")]
    [InlineData("ftp://api.openai.com/v1")]
    [InlineData("https://user:pass@api.openai.com/v1")]
    [InlineData("https://api.openai.com/v1#section")]
    [InlineData("https://api.openai.com:22/v1")]
    [InlineData("https://api.openai.com:80/v1")]
    [InlineData("https://api.openai.com:445/v1")]
    [InlineData("https://localhost/v1")]
    [InlineData("https://localhost./v1")]
    [InlineData("https://api.localhost/v1")]
    [InlineData("https://ollama.local/v1")]
    [InlineData("https://llm.internal/v1")]
    [InlineData("https://127.0.0.1/v1")]
    [InlineData("https://0.0.0.0/v1")]
    [InlineData("https://10.0.0.1/v1")]
    [InlineData("https://100.64.0.1/v1")]
    [InlineData("https://169.254.169.254/latest/meta-data")]
    [InlineData("https://172.16.0.1/v1")]
    [InlineData("https://192.168.1.10/v1")]
    [InlineData("https://224.0.0.1/v1")]
    [InlineData("https://[::1]/v1")]
    [InlineData("https://[fc00::1]/v1")]
    [InlineData("https://[fd12:3456::1]/v1")]
    [InlineData("https://[fe80::1]/v1")]
    [InlineData("https://[::ffff:127.0.0.1]/v1")]
    [InlineData("https://[::ffff:169.254.169.254]/v1")]
    public void ValidateAndNormalizeCustomEndpoint_UnsafeOrInvalidUrls_Rejects(string? input)
    {
        var (isValid, normalizedUri, errorMessage) = AiEndpointValidator.ValidateAndNormalizeCustomEndpoint(input);

        isValid.Should().BeFalse();
        normalizedUri.Should().BeNull();
        errorMessage.Should().NotBeNullOrWhiteSpace();
    }

    [Theory]
    [InlineData("93.184.216.34", false)]
    [InlineData("8.8.8.8", false)]
    [InlineData("2606:2800:220:1:248:1893:25c8:1946", false)]
    [InlineData("0.0.0.1", true)]
    [InlineData("10.255.255.254", true)]
    [InlineData("100.64.0.5", true)]
    [InlineData("127.0.0.5", true)]
    [InlineData("169.254.169.254", true)]
    [InlineData("172.31.255.1", true)]
    [InlineData("172.32.0.1", false)]
    [InlineData("192.168.0.1", true)]
    [InlineData("198.18.0.1", true)]
    [InlineData("224.0.0.1", true)]
    [InlineData("::1", true)]
    [InlineData("fc00::1", true)]
    [InlineData("fe80::1", true)]
    [InlineData("::ffff:10.0.0.1", true)]
    [InlineData("::ffff:127.0.0.1", true)]
    [InlineData("::ffff:8.8.8.8", false)]
    [InlineData("64:ff9b::127.0.0.1", true)]
    [InlineData("64:ff9b::169.254.169.254", true)]
    public void IsBlockedIpAddress_DetectsPrivateAndAllowsPublic(string ipString, bool expectedBlocked)
    {
        var ip = IPAddress.Parse(ipString);
        AiEndpointValidator.IsBlockedIpAddress(ip).Should().Be(expectedBlocked);
    }

    [Fact]
    public void ValidateResolvedAddresses_EmptyOrMixedWithPrivate_ThrowsAiEndpointBlockedException()
    {
        var emptyAct = () => AiEndpointValidator.ValidateResolvedAddresses([]);
        emptyAct.Should().Throw<AiEndpointBlockedException>();

        var mixedAct = () => AiEndpointValidator.ValidateResolvedAddresses([
            IPAddress.Parse("93.184.216.34"),
            IPAddress.Parse("10.0.0.5")
        ]);
        mixedAct.Should().Throw<AiEndpointBlockedException>();

        var publicAct = () => AiEndpointValidator.ValidateResolvedAddresses([
            IPAddress.Parse("93.184.216.34"),
            IPAddress.Parse("8.8.8.8")
        ]);
        publicAct.Should().NotThrow();
    }

    [Fact]
    public void HasSameOrigin_ComparesSchemeHostAndPort()
    {
        AiEndpointValidator.HasSameOrigin(
            new Uri("https://API.GROQ.COM/openai/v1/chat/completions"),
            new Uri("https://api.groq.com:443/v2/chat/completions")).Should().BeTrue();

        AiEndpointValidator.HasSameOrigin(
            new Uri("https://api.groq.com/v1/chat/completions"),
            new Uri("https://evil.example.com/v1/chat/completions")).Should().BeFalse();

        AiEndpointValidator.HasSameOrigin(
            new Uri("https://api.groq.com:8443/v1/chat/completions"),
            new Uri("https://api.groq.com/v1/chat/completions")).Should().BeFalse();
    }

    [Theory]
    [InlineData("https://api.groq.com/openai/v1/chat/completions", "https://api.groq.com/openai/v1/models")]
    [InlineData("https://proxy.example.com/chat/completions", "https://proxy.example.com/models")]
    [InlineData("https://proxy.example.com:8443/v1/chat/completions", "https://proxy.example.com:8443/v1/models")]
    [InlineData("https://example.openai.azure.com/openai/deployments/gpt4/chat/completions?api-version=2024-06-01",
                "https://example.openai.azure.com/openai/deployments/gpt4/models?api-version=2024-06-01")]
    public void DeriveModelsEndpointUri_ReplacesSuffixAndPreservesPortAndQuery(string input, string expected)
    {
        var result = AiEndpointValidator.DeriveModelsEndpointUri(new Uri(input));
        result.AbsoluteUri.Should().Be(expected);
    }
}
