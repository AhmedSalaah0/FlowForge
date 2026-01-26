using FlowForge.Core.DTO;

namespace FlowForge.Core.ServiceContracts
{
    public interface IAIService
    {
        Task<AIResponse> ProcessPrompt(Guid projectId, Guid userId, string prompt);
    }
}
