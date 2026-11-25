namespace FlowForge.Core.DTO;

public class TaskBoardViewModel
{
    public Guid ProjectId { get; set; }
    public string ProjectTitle { get; set; } = string.Empty;
    public string SelectedColor { get; set; } = "#5e6ad2";
    public string Visibility { get; set; } = "Private";
    public Guid CurrentUserId { get; set; }
    public string CurrentUserRole { get; set; } = "Member";
    public bool CanManage { get; set; }
    public List<BoardMemberDto> Members { get; set; } = [];
    public List<BoardSectionDto> Sections { get; set; } = [];
    public List<BoardTaskDto> Tasks { get; set; } = [];
}

public class BoardMemberDto
{
    public Guid MemberId { get; set; }
    public string PersonName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = "Member";
}

public class BoardSectionDto
{
    public Guid SectionId { get; set; }
    public string SectionName { get; set; } = string.Empty;
}

public class BoardTaskDto
{
    public Guid TaskId { get; set; }
    public Guid? SectionId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Status { get; set; } = "Pending";
    public decimal? Order { get; set; }
    public Guid? AssigneeId { get; set; }
    public string? AssigneeName { get; set; }
    public DateTime? ScheduleDateTime { get; set; }
    public bool IsRecurring { get; set; }
    public int RecurringInterval { get; set; }
    public Guid CreatedById { get; set; }
    public DateTime? CreatedAt { get; set; }
}

public class ScheduleTaskJsonRequest
{
    public Guid ProjectId { get; set; }
    public Guid TaskId { get; set; }
    public DateTimeOffset ScheduleDateTime { get; set; }
    public bool IsRecurring { get; set; }
    public int RecurringInterval { get; set; }
}

public class DeleteTaskJsonRequest
{
    public Guid ProjectId { get; set; }
    public Guid TaskId { get; set; }
}

public class DeleteSectionJsonRequest
{
    public Guid ProjectId { get; set; }
    public Guid SectionId { get; set; }
}

public class RemoveMemberJsonRequest
{
    public Guid ProjectId { get; set; }
    public Guid MemberId { get; set; }
}
