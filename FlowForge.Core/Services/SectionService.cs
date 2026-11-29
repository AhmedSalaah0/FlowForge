using FlowForge.Core.Domain.Entities;
using FlowForge.Core.Domain.RepositoryContract;
using FlowForge.Core.DTO;
using FlowForge.Core.ServiceContracts;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace FlowForge.Core.Services
{
    public class SectionService(ISectionRepository sectionRepository, IProjectService projectService) : ISectionService
    {
        private readonly ISectionRepository _sectionRepository = sectionRepository;
        public async Task<SectionResponse> AddSection(Guid userId, SectionAddRequest sectionAddRequest)
        {
            ArgumentNullException.ThrowIfNull(sectionAddRequest);
            var project = await projectService.GetProjectById(userId, sectionAddRequest.ProjectId);
            ProjectAccessGuard.RequireManager(project, userId);

            sectionAddRequest.CreatedById = userId;
            var section = sectionAddRequest.ToSection();

            var result = await _sectionRepository.AddSection(section);
            if (!result)
            {
                throw new InvalidOperationException("Failed to add section");
            }
            return section.ToSectionResponse();
        }

        public async Task<bool> DeleteSection(Guid userId, Guid projectId, Guid sectionId)
        {
            if (userId == Guid.Empty || projectId == Guid.Empty || sectionId == Guid.Empty)
            {
                throw new ArgumentException("Invalid userId, projectId, or sectionId");
            }
            var section = await _sectionRepository.GetProjectSectionById(sectionId);
           
            if (section == null)
            {
                throw new KeyNotFoundException("Section not found");
            }
            if (section.ProjectId != projectId)
            {
                throw new ArgumentException("Section does not belong to the specified project.");
            }
            var project = await projectService.GetProjectById(userId, projectId);
            ProjectAccessGuard.RequireManager(project, userId);

            var result = await _sectionRepository.DeleteSection(sectionId);
            if (!result)
            {
                throw new InvalidOperationException("Failed to delete section");
            }
            return true;
        }

        public async Task<SectionResponse> EditSectionName(Guid userId, SectionUpdateRequest sectionUpdateRequest)
        {
            ArgumentNullException.ThrowIfNull(sectionUpdateRequest);

            var project = await projectService.GetProjectById(userId, sectionUpdateRequest.ProjectId) 
                ?? throw new KeyNotFoundException("Project not found");

            ProjectAccessGuard.RequireManager(project, userId);

            var section = await _sectionRepository.GetProjectSectionById(sectionUpdateRequest.SectionId) ?? throw new KeyNotFoundException($"{nameof(SectionService)}.{nameof(EditSectionName)}", new Exception("Invalid section Id"));
            if (section.ProjectId != sectionUpdateRequest.ProjectId)
            {
                throw new ArgumentException("Section does not belong to the specified project.");
            }

            section.SectionName = sectionUpdateRequest.SectionName ?? throw new ArgumentNullException(nameof(sectionUpdateRequest.SectionName), "Section name cannot be null or empty");
            
            var updatedSection = await _sectionRepository.EditSectionName(section) ?? throw new InvalidOperationException("Failed to update section name");
            return updatedSection.ToSectionResponse();
        }

        public Task<List<SectionWithTasksResponse>> GetAllProjectSections(Guid userId, Guid projectId)
        {
            throw new NotImplementedException();
        }

        public Task<SectionWithTasksResponse?> GetSectionById(Guid userId, Guid sectionId)
        {
            throw new NotImplementedException();
        }
    }
}
