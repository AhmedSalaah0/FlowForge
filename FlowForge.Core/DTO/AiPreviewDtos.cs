using FlowForge.Core.Enums;

namespace FlowForge.Core.DTO;

public class AiChatMessageDto
{
    public string Role { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
}

public class AiPreviewRequest
{
    public Guid ProjectId { get; set; }
    public string Prompt { get; set; } = string.Empty;
    public List<AiChatMessageDto>? History { get; set; }
}

public class AiPreviewResponse
{
    public bool IsClarification { get; set; }
    public bool SaveToHistory { get; set; } = true;
    public bool RequiresConfiguration { get; set; }
    public string? Reply { get; set; }
    public string? Reasoning { get; set; }
    public List<AiSectionOperationDto> Sections { get; set; } = [];
}

public sealed class AiStreamEventDto
{
    public string Type { get; init; } = string.Empty; // "status" | "reasoning" | "result" | "error"
    public string? Text { get; init; }
    public AiPreviewResponse? Result { get; init; }
}

public class AiSectionOperationDto
{
    public AiAction SectionAction { get; set; }
    public bool ApplySectionAction { get; set; } = true;
    public Guid? SectionId { get; set; }
    public string? ClientTempId { get; set; }
    public string SectionName { get; set; } = string.Empty;
    public List<AiTaskOperationDto> Tasks { get; set; } = [];
}

public class AiTaskOperationDto
{
    public AiAction TaskAction { get; set; }
    public Guid? TaskId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public ProjectTaskStatus Status { get; set; } = ProjectTaskStatus.Pending;
    public Guid? AssigneeId { get; set; }
    public string? AssigneeName { get; set; }
    public DateTime? ScheduleDateTime { get; set; }
    public bool IsRecurring { get; set; }
    public int RecurringInterval { get; set; }
}

public class AiApplyRequest
{
    public Guid ProjectId { get; set; }
    public List<AiSectionOperationDto> Operations { get; set; } = [];
}

public class AiApplyResult
{
    public int SectionsCreated { get; set; }
    public int SectionsEdited { get; set; }
    public int SectionsDeleted { get; set; }
    public int TasksCreated { get; set; }
    public int TasksEdited { get; set; }
    public int TasksDeleted { get; set; }
    public List<string> SkippedWarnings { get; set; } = [];
}
