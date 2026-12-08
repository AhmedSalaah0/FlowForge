using FlowForge.Core.Enums;
using System.Text.Json.Serialization;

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
        private string? _description;
        private string? _status;
        private string? _assigneeId;
        private string? _scheduleDateTime;
        private bool? _isRecurring;
        private int? _recurringInterval;

        public AiAction TaskAction { get; set; }
        public string? TaskId { get; set; }
        public string? Title { get; set; }

        public string? Description
        {
            get => _description;
            set { _description = value; HasDescription = true; }
        }

        public string? Status
        {
            get => _status;
            set { _status = value; HasStatus = true; }
        }

        public string? AssigneeId
        {
            get => _assigneeId;
            set { _assigneeId = value; HasAssigneeId = true; }
        }

        public string? ScheduleDateTime
        {
            get => _scheduleDateTime;
            set { _scheduleDateTime = value; HasScheduleDateTime = true; }
        }

        public bool? IsRecurring
        {
            get => _isRecurring;
            set { _isRecurring = value; HasIsRecurring = true; }
        }

        public int? RecurringInterval
        {
            get => _recurringInterval;
            set { _recurringInterval = value; HasRecurringInterval = true; }
        }

        [JsonIgnore] public bool HasDescription { get; private set; }
        [JsonIgnore] public bool HasStatus { get; private set; }
        [JsonIgnore] public bool HasAssigneeId { get; private set; }
        [JsonIgnore] public bool HasScheduleDateTime { get; private set; }
        [JsonIgnore] public bool HasIsRecurring { get; private set; }
        [JsonIgnore] public bool HasRecurringInterval { get; private set; }
    }
}
