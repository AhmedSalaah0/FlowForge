using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Identity;
using FlowForge.Core.Domain.IdentityEntities;
using FlowForge.Core.ServiceContracts;
namespace FlowForge.UI.Controllers
{
    [Controller]
    [Route("[controller]")]
    [Authorize]
    public class AIController : Controller
    {
        private readonly IAIService _aiService;
        private readonly UserManager<ApplicationUser> _userManager;

        public AIController(IAIService aiService, UserManager<ApplicationUser> userManager)
        {
            _aiService = aiService;
            _userManager = userManager;
        }

        [HttpPost]
        [Route("Refine")]
        public async Task<IActionResult> Refine([FromBody] AIRequest request)
        {
            if (request == null)
            {
                return BadRequest("Invalid request body");
            }
            
            var user = await _userManager.GetUserAsync(User);
            if (user == null) 
            {
                return Unauthorized();
            }

            var response = await _aiService.ProcessPrompt(request.ProjectId, user.Id, request.Message);
            return Ok(response);
        }
    }

    public class AIRequest
    {
        public Guid ProjectId { get; set; }
        public string Message { get; set; }
    }
}
