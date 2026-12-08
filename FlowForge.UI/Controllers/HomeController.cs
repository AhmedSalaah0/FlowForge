using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FlowForge.UI.Controllers;

[AllowAnonymous]
public class HomeController : Controller
{
    [HttpGet("/")]
    [HttpHead("/")]
    public IActionResult Index()
    {
        if (User.Identity?.IsAuthenticated == true)
        {
            return RedirectToAction("Index", "Projects");
        }

        return View();
    }

    [HttpGet("/welcome")]
    [HttpHead("/welcome")]
    public IActionResult Welcome()
    {
        return View("Index");
    }
}
