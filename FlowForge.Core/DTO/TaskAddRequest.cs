using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Enums;

namespace FlowForge.Core.DTO
{
    public class TaskAddRequest
    {
        public string? Title { get; set; }
        public string? Description { get; set; }
        public Guid ProjectId { get; set; }
        public Guid SectionId { get; set; }
        public string Status { get; set; } = "Pending";
        public decimal? Order { get; set; }

        public ProjectTask ToTask()
        {
            var status = ProjectTaskStatus.Pending;
            if (!string.IsNullOrWhiteSpace(Status))
            {
                if (!Enum.TryParse<ProjectTaskStatus>(Status, true, out var parsed) || !Enum.IsDefined(parsed))
                {
                    throw new ArgumentException($"Invalid task status '{Status}'.", nameof(Status));
                }
                status = parsed;
            }

            return new ProjectTask()
            {
                Title = Title,
                Description = Description,
                ProjectId = ProjectId,
                SectionId = SectionId,
                Status = status,
                Order = Order
            };
        }
    }
}
