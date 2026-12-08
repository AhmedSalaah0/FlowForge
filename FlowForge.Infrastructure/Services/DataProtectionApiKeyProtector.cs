using FlowForge.Core.ServiceContracts;
using Microsoft.AspNetCore.DataProtection;

namespace FlowForge.Infrastructure.Services;

public sealed class DataProtectionApiKeyProtector(IDataProtectionProvider dataProtectionProvider) : IApiKeyProtector
{
    public string Protect(Guid userId, string plaintext)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID is required.", nameof(userId));
        }

        if (string.IsNullOrWhiteSpace(plaintext))
        {
            throw new ArgumentException("Plaintext API key cannot be empty.", nameof(plaintext));
        }

        return CreateUserProtector(userId).Protect(plaintext);
    }

    public string Unprotect(Guid userId, string ciphertext)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID is required.", nameof(userId));
        }

        if (string.IsNullOrWhiteSpace(ciphertext))
        {
            throw new ArgumentException("Ciphertext API key cannot be empty.", nameof(ciphertext));
        }

        return CreateUserProtector(userId).Unprotect(ciphertext);
    }

    private IDataProtector CreateUserProtector(Guid userId)
    {
        return dataProtectionProvider.CreateProtector($"FlowForge.UserAiApiKeys.v1:{userId:N}");
    }
}
