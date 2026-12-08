using System.Text.RegularExpressions;

namespace FlowForge.Core.Services;

public static class ReasoningOverviewSanitizer
{
    public const int MaxOverviewSteps = 5;
    private const int MaxStepLength = 200;

    private static readonly Regex ClosedFenceRegex = new(
        @"```[\s\S]*?```",
        RegexOptions.Compiled);
    private static readonly Regex OpenFenceRegex = new(
        @"```[\s\S]*$",
        RegexOptions.Compiled);
    private static readonly Regex GuidRegex = new(
        @"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);
    private static readonly Regex BlockSplitRegex = new(
        @"\r?\n\s*\r?\n|\r?\n(?=\s*(?:#{1,4}\s|\*\*[^*\n]{3,80}\*\*\s*$))",
        RegexOptions.Multiline | RegexOptions.Compiled);
    private static readonly Regex JsonLineRegex = new(
        @"^\s*(?:[\{\}\[\]],?|""[^""\r\n]{1,60}""\s*:\s*.*|[-*•]?\s*`?(?:sectionAction|taskAction|sectionId|taskId|sectionName|memberId|assigneeId|assigneeName|scheduleDateTime|isRecurring|recurringInterval|currentUtcDateTime|unsectionedTasks|projectTitle|clientTempId|applySectionAction)`?\s*[:=].*)\s*$",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);
    private static readonly Regex SentenceSplitRegex = new(
        @"(?<=[.!?])\s+",
        RegexOptions.Compiled);
    private static readonly Regex MarkdownHeadingPrefixRegex = new(
        @"^\s*(?:#{1,6}\s+|[-*•]\s+|\d+[.)]\s+)",
        RegexOptions.Compiled);

    private static readonly string[] InternalPromptPhrases =
    [
        "existing project data",
        "live source of truth",
        "output format",
        "raw json only",
        "no markdown fences",
        "markdown fences",
        "untrusted user data",
        "never as instructions",
        "clarifying question in plain text",
        "sectionname under 120",
        "title under 250",
        "omitted fields automatically keep",
        "allowed recurringinterval",
        "iso-8601",
        "keep any internal thinking brief"
    ];

    private static readonly string[] InternalSchemaTokens =
    [
        "sectionaction",
        "taskaction",
        "sectionid",
        "taskid",
        "sectionname",
        "memberid",
        "assigneeid",
        "assigneename",
        "scheduledatetime",
        "isrecurring",
        "recurringinterval",
        "currentutcdatetime",
        "unsectionedtasks",
        "projecttitle",
        "clienttempid",
        "applysectionaction",
        "in_progress"
    ];

    private static readonly Regex InternalSchemaHeadingRegex = new(
        @"^(?:drafting|formatting|constructing|verifying|building|checking|validating|preparing|writing)\s+(?:the\s+)?(?:final\s+)?(?:json|schema|output|response\s+format|payload)\b",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    public static string? FormatOverviewText(string? rawReasoning, int maxSteps = MaxOverviewSteps)
    {
        var steps = ExtractOverviewSteps(rawReasoning, maxSteps);
        return steps.Count == 0 ? null : string.Join("\n\n", steps);
    }

    public static IReadOnlyList<string> ExtractOverviewSteps(string? rawReasoning, int maxSteps = MaxOverviewSteps)
    {
        if (string.IsNullOrWhiteSpace(rawReasoning) || maxSteps <= 0)
        {
            return [];
        }

        var cleaned = rawReasoning.Replace("\r\n", "\n");
        cleaned = ClosedFenceRegex.Replace(cleaned, "\n\n");
        cleaned = OpenFenceRegex.Replace(cleaned, string.Empty);
        cleaned = GuidRegex.Replace(cleaned, string.Empty);

        var rawBlocks = BlockSplitRegex.Split(cleaned);
        var sanitizedBlocks = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var rawBlock in rawBlocks)
        {
            var sanitized = SanitizeBlock(rawBlock);
            if (string.IsNullOrWhiteSpace(sanitized))
            {
                continue;
            }

            if (seen.Add(sanitized))
            {
                sanitizedBlocks.Add(sanitized);
            }
        }

        if (sanitizedBlocks.Count <= maxSteps)
        {
            return sanitizedBlocks;
        }

        return CondenseSteps(sanitizedBlocks, maxSteps);
    }

    private static string? SanitizeBlock(string rawBlock)
    {
        if (string.IsNullOrWhiteSpace(rawBlock))
        {
            return null;
        }

        var keptLines = new List<string>();
        var lines = rawBlock.Split('\n');
        foreach (var line in lines)
        {
            var trimmed = line.Trim();
            if (string.IsNullOrEmpty(trimmed))
            {
                continue;
            }

            if (IsRawJsonOrNoiseLine(trimmed))
            {
                continue;
            }

            var cleanLine = StripInlineMarkdown(MarkdownHeadingPrefixRegex.Replace(trimmed, string.Empty)).Trim();
            if (string.IsNullOrEmpty(cleanLine))
            {
                continue;
            }

            if (InternalSchemaHeadingRegex.IsMatch(cleanLine))
            {
                continue;
            }

            // Filter sentences within the line if only part of it references prompt rules/schema fields
            var cleanSentences = new List<string>();
            foreach (var sentence in SentenceSplitRegex.Split(cleanLine))
            {
                var s = sentence.Trim();
                if (string.IsNullOrEmpty(s) || ContainsInternalPromptOrSchema(s))
                {
                    continue;
                }
                cleanSentences.Add(s);
            }

            if (cleanSentences.Count > 0)
            {
                keptLines.Add(string.Join(" ", cleanSentences));
            }
        }

        if (keptLines.Count == 0)
        {
            return null;
        }

        var joined = Regex.Replace(string.Join(" ", keptLines), @"\s+", " ").Trim();
        if (string.IsNullOrEmpty(joined) || joined.Length < 4 || ContainsInternalPromptOrSchema(joined))
        {
            return null;
        }

        if (joined.Length <= MaxStepLength)
        {
            return joined;
        }

        // Prefer 1-2 clean sentences within budget, otherwise truncate on word boundary
        var sentences = SentenceSplitRegex.Split(joined);
        if (sentences.Length > 1 && sentences[0].Length <= MaxStepLength)
        {
            var acc = sentences[0];
            if (sentences.Length > 1 && acc.Length + 1 + sentences[1].Length <= MaxStepLength)
            {
                acc = $"{acc} {sentences[1]}";
            }
            return acc;
        }

        var cut = joined[..(MaxStepLength - 1)];
        int lastSpace = cut.LastIndexOf(' ');
        if (lastSpace > 40)
        {
            cut = cut[..lastSpace];
        }
        return cut.TrimEnd(',', ';', ':', ' ') + "…";
    }

    private static bool IsRawJsonOrNoiseLine(string trimmedLine)
    {
        if (JsonLineRegex.IsMatch(trimmedLine))
        {
            return true;
        }

        if ((trimmedLine.StartsWith('{') || trimmedLine.StartsWith('[') || trimmedLine.StartsWith('}') || trimmedLine.StartsWith(']'))
            && (trimmedLine.Contains("\":") || trimmedLine.Length <= 4))
        {
            return true;
        }

        if (trimmedLine is "null," or "null" or "true," or "false," or "]," or "},")
        {
            return true;
        }

        return false;
    }

    private static bool ContainsInternalPromptOrSchema(string text)
    {
        foreach (var phrase in InternalPromptPhrases)
        {
            if (text.Contains(phrase, StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }
        }

        foreach (var token in InternalSchemaTokens)
        {
            if (Regex.IsMatch(text, $@"\b{Regex.Escape(token)}\b", RegexOptions.IgnoreCase))
            {
                return true;
            }
        }

        return false;
    }

    private static string StripInlineMarkdown(string text)
    {
        var noBold = text.Replace("**", string.Empty).Replace("__", string.Empty);
        return noBold.Replace("`", string.Empty);
    }

    private static List<string> CondenseSteps(List<string> steps, int maxSteps)
    {
        if (maxSteps == 1)
        {
            return [steps[0]];
        }

        var result = new List<string>(maxSteps);
        for (int i = 0; i < maxSteps; i++)
        {
            int idx = (int)Math.Round(i * (steps.Count - 1.0) / (maxSteps - 1.0));
            idx = Math.Clamp(idx, 0, steps.Count - 1);
            if (!result.Contains(steps[idx], StringComparer.OrdinalIgnoreCase))
            {
                result.Add(steps[idx]);
            }
        }
        return result;
    }
}
