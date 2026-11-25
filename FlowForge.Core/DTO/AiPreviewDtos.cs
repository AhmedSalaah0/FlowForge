using FlowForge.Core.Enums;

namespace FlowForge.Core.DTO;

public class AiPreviewRequest
{
    public Guid ProjectId { get; set; }
    public string Prompt { get; set; } = string.Empty;
}

public class AiPreviewResponse
{
    public bool IsClarification { get; set; }
    public string? Reply { get; set; }
    public List<AiSectionOperationDto> Sections { get; set; } = [];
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
