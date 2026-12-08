namespace FlowForge.Core.ServiceContracts;

public interface IApiKeyProtector
{
    string Protect(Guid userId, string plaintext);
    string Unprotect(Guid userId, string ciphertext);
}
