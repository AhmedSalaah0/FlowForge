using System.Text;
using System.Text.RegularExpressions;

namespace FlowForge.Core.Services;

public sealed class StreamingThinkTagParser
{
    private static readonly Regex OpenTagRegex = new(
        @"^<(?:think(?:ing)?|thought)\b[^>]*>",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);
    private static readonly Regex CloseTagRegex = new(
        @"^</(?:think(?:ing)?|thought)>",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private readonly StringBuilder _buffer = new();
    private bool _inThinking;

    public (string ReasoningDelta, string ContentDelta) Feed(string? chunk)
    {
        if (string.IsNullOrEmpty(chunk))
        {
            return (string.Empty, string.Empty);
        }

        _buffer.Append(chunk);
        return DrainBuffer(flushIncomplete: false);
    }

    public (string ReasoningDelta, string ContentDelta) Flush()
    {
        return DrainBuffer(flushIncomplete: true);
    }

    private (string ReasoningDelta, string ContentDelta) DrainBuffer(bool flushIncomplete)
    {
        if (_buffer.Length == 0)
        {
            return (string.Empty, string.Empty);
        }

        var reasoningSb = new StringBuilder();
        var contentSb = new StringBuilder();

        while (_buffer.Length > 0)
        {
            var text = _buffer.ToString();
            int ltIndex = text.IndexOf('<');

            if (ltIndex < 0)
            {
                AppendTarget(text, reasoningSb, contentSb);
                _buffer.Clear();
                break;
            }

            if (ltIndex > 0)
            {
                AppendTarget(text[..ltIndex], reasoningSb, contentSb);
                _buffer.Remove(0, ltIndex);
                continue;
            }

            // Text starts with '<'
            int gtIndex = text.IndexOf('>');
            if (gtIndex < 0)
            {
                if (flushIncomplete || !CouldBeKnownTagPrefix(text))
                {
                    AppendTarget("<", reasoningSb, contentSb);
                    _buffer.Remove(0, 1);
                    continue;
                }
                // Wait for more characters to arrive
                break;
            }

            if (!_inThinking)
            {
                var openMatch = OpenTagRegex.Match(text);
                if (openMatch.Success)
                {
                    _inThinking = true;
                    _buffer.Remove(0, openMatch.Length);
                    continue;
                }
            }
            else
            {
                var closeMatch = CloseTagRegex.Match(text);
                if (closeMatch.Success)
                {
                    _inThinking = false;
                    _buffer.Remove(0, closeMatch.Length);
                    continue;
                }
            }

            // Not a think/thought tag -> emit '<' literally and keep scanning
            AppendTarget("<", reasoningSb, contentSb);
            _buffer.Remove(0, 1);
        }

        return (reasoningSb.ToString(), contentSb.ToString());
    }

    private void AppendTarget(string text, StringBuilder reasoningSb, StringBuilder contentSb)
    {
        if (string.IsNullOrEmpty(text)) return;
        if (_inThinking)
        {
            reasoningSb.Append(text);
        }
        else
        {
            contentSb.Append(text);
        }
    }

    private bool CouldBeKnownTagPrefix(string candidate)
    {
        if (candidate.Length > 32)
        {
            return false;
        }

        string[] prefixes = _inThinking
            ? ["</think>", "</thinking>", "</thought>"]
            : ["<think", "<thinking", "<thought"];

        foreach (var target in prefixes)
        {
            int compareLen = Math.Min(candidate.Length, target.Length);
            if (candidate.AsSpan(0, compareLen).Equals(target.AsSpan(0, compareLen), StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }
        }

        return false;
    }
}
