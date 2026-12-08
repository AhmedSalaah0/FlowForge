using System.Text.Json.Serialization;

namespace FlowForge.Core.Enums;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum AiProvider
{
    Default = 0,
    OpenRouter = 1,
    OpenAI = 2,
    Gemini = 3,
    Anthropic = 4,
    Custom = 5
}
