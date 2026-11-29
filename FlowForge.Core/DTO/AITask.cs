using FlowForge.Core.Enums;

namespace FlowForge.Core.DTO
{
    public class AIGeneratedSection
    {
        public AiAction SectionAction { get; set; }
        public string? SectionId { get; set; } // CHANGED to string
        public string? SectionName { get; set; }
        public List<AITask?>? Tasks { get; set; }
    }

    public class AITask
    {
        public AiAction TaskAction { get; set; }
        public string? TaskId { get; set; }
        public string? Title { get; set; }
        public string? Description { get; set; }
        public string? Status { get; set; }
        public string? AssigneeId { get; set; }
        public string? ScheduleDateTime { get; set; }
        public bool? IsRecurring { get; set; }
        public int? RecurringInterval { get; set; }
    }
}
