using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Identity;
using FlowForge.Core.Domain.IdentityEntities;
using FlowForge.Core.ServiceContracts;
namespace FlowForge.UI.Controllers
{
    [Controller]
    [Route("[controller]")]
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
        [IgnoreAntiforgeryToken]
        public async Task<IActionResult> Refine([FromBody] AIRequest request)
        {
            if (request == null)
            {
                Console.WriteLine("Received AI Request: request body was null or invalid JSON.");
                return BadRequest("Invalid request body");
            }
            Console.WriteLine($"Received AI Request: ProjectId={request.ProjectId}, Message={request.Message}");
            
            var user = await _userManager.GetUserAsync(User);
            if (user == null) 
            {
                Console.WriteLine("User not found");
                return Unauthorized();
            }

            try 
            {
                var response = await _aiService.ProcessPrompt(request.ProjectId, user.Id, request.Message);
                return Ok(response);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error in AI Service: {ex.Message}");
                return StatusCode(500, ex.Message);
            }
        }
    }

    public class AIRequest
    {
        public Guid ProjectId { get; set; }
        public string Message { get; set; }
    }
}
