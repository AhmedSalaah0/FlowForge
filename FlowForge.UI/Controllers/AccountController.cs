using FlowForge.Core.Domain.IdentityEntities;
using FlowForge.Core.DTO;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.UI.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore.Metadata.Internal;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.WebUtilities;
using System.ComponentModel.DataAnnotations;
using System.Text;
using System.Threading.Tasks;

namespace FlowForge.UI.Controllers
{
    [Controller]
    [Route("[controller]/[action]")]
    public class AccountController(
        UserManager<ApplicationUser> _userManager,
        SignInManager<ApplicationUser> _signInManager,
        IEmailSender sender,
        ILogger<AccountController> logger) : Controller
    {

        [HttpGet]
        [AllowAnonymous]
        public IActionResult Login()
        {
            if (_signInManager.IsSignedIn(User))
            {
                return RedirectToAction("Index", "Projects");
            }
            return View();
        }

        [HttpPost]
        [Authorize("NotAuthenticated")]
        public async Task<IActionResult> Login(LoginDTO loginDTO, string? ReturnUrl)
        {
            if (!ModelState.IsValid)
            {
                return View(loginDTO);
            }
            ApplicationUser? user = await _userManager.FindByEmailAsync(loginDTO.Email);
            if (user == null)
            {
                ModelState.AddModelError(nameof(LoginDTO.Email), "Invalid Email or Password");
                return View(loginDTO);
            }
            var result = await _signInManager.PasswordSignInAsync(user, loginDTO.Password, loginDTO.RememberMe, false);
            if (result.Succeeded)
            {
                if (!ReturnUrl.IsNullOrEmpty() && Url.IsLocalUrl(ReturnUrl))
                {
                    return LocalRedirect(ReturnUrl);
                }
                return RedirectToAction("Index", "Projects");
            }
            else
            {
                ModelState.AddModelError(nameof(LoginDTO.Email), "Invalid Email or Password");
                return View();
            }
        }

        [HttpGet]
        [AllowAnonymous]
        public IActionResult Register()
        {
            if (_signInManager.IsSignedIn(User))
            {
                return RedirectToAction("Index", "Projects");
            }
            return View();
        }

        [HttpPost]
        [Authorize("NotAuthenticated")]
        public async Task<IActionResult> Register(RegisterDTO registerDTO)
        {
            if (!ModelState.IsValid)
            {
                return View(registerDTO);
            }

            var existingUser = await _userManager.FindByEmailAsync(registerDTO.Email);
            if (existingUser != null)
            {
                ModelState.AddModelError(nameof(RegisterDTO.Email), "Email is already in use");
                return View(registerDTO);
            }

            var user = new ApplicationUser
            {
                UserName = registerDTO.Email,
                Email = registerDTO.Email,
                PersonName = registerDTO.PersonName
            };

            var result = await _userManager.CreateAsync(user, registerDTO.Password);

            if (result.Succeeded)
            {
                await _signInManager.SignInAsync(user, isPersistent: false);
                return RedirectToAction("Index", "Projects");
            }
            else
            {
                foreach (var error in result.Errors)
                {
                    ModelState.AddModelError("", error.Description);
                }
                return View(registerDTO);
            }
        }

        [HttpPost]
        public async Task<IActionResult> Logout()
        {
            await _signInManager.SignOutAsync();
            return RedirectToAction("Login", "Account");
        }

        [HttpGet]
        [Authorize("NotAuthenticated")]
        public IActionResult ForgotPassword()
        {
            return View();
        }

        [HttpPost]
        [Authorize("NotAuthenticated")]
        public async Task<IActionResult> ForgotPassword(string email)
        {
            if (string.IsNullOrWhiteSpace(email))
            {
                ModelState.AddModelError("Email", "Email address is required.");
                return View();
            }

            const string confirmationMessage = "If an account with that email exists, a reset password link has been sent to your email (Check spam box).";
            var user = await _userManager.FindByEmailAsync(email);
            if (user == null)
            {
                ViewBag.Message = confirmationMessage;
                return View();
            }
            var token = await _userManager.GeneratePasswordResetTokenAsync(user);
            var encodedToken = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token));
            var resetLink = Url.Action("ResetPassword", "Account",
                new { token = encodedToken, email },
                Request.Scheme);
            try
            {
                await sender.SendEmailAsync(email, "Reset Password", $"Please reset your password by clicking here: <a href=\"{resetLink}\">link</a>");
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Failed to send password reset email.");
                ModelState.AddModelError("Email Sending Failed", "Unable to send password reset email right now. Please try again later.");
                return View();
            }
            ViewBag.Message = confirmationMessage;
            return View();
        }

        [HttpGet]
        [Authorize("NotAuthenticated")]
        public async Task<IActionResult> ResetPassword(string token, string email)
        {
            if (token == null || email == null)
            {
                return BadRequest("Invalid user or token is expired");
            }
            var resetPasswordDTO = new ResetPasswordDTO { Email = email, token = token };
            return View(resetPasswordDTO);
        }


        [HttpPost]
        [Authorize("NotAuthenticated")]
        public async Task<IActionResult> ResetPassword(ResetPasswordDTO resetPasswordDTO)
        {
            if (!ModelState.IsValid)
            {
                return View(resetPasswordDTO);
            }

            var user = await _userManager.FindByEmailAsync(resetPasswordDTO.Email);
            if (user == null)
            {
                ModelState.AddModelError("Email", "User not found");
                return View(resetPasswordDTO);
            }

            string decodedToken;
            try
            {
                decodedToken = Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(resetPasswordDTO.token));
            }
            catch (FormatException)
            {
                ModelState.AddModelError("", "Invalid or expired password reset token.");
                return View(resetPasswordDTO);
            }

            var result = await _userManager.ResetPasswordAsync(user, decodedToken, resetPasswordDTO.Password);
            if (result.Succeeded)
            {
                return RedirectToAction("Login", "Account");
            }
            else
            {
                foreach (var error in result.Errors)
                {
                    ModelState.AddModelError("", error.Description);
                }
                return View(resetPasswordDTO);
            }
        }

        [HttpGet]
        public async Task<IActionResult> Me()
        {
            var user = await _userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized();
            }

            return PartialView("_ProfilePartialView", user);
        }

        [HttpGet]
        public async Task<IActionResult> ProfileSummary()
        {
            var user = await _userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized(new { error = "User not found" });
            }

            var name = !string.IsNullOrWhiteSpace(user.PersonName)
                ? user.PersonName.Trim()
                : (!string.IsNullOrWhiteSpace(user.Email) ? user.Email.Trim() : "User");
            var parts = name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            var initials = parts.Length >= 2
                ? $"{char.ToUpperInvariant(parts[0][0])}{char.ToUpperInvariant(parts[1][0])}"
                : char.ToUpperInvariant(name[0]).ToString();

            return Ok(new
            {
                userId = user.Id,
                personName = name,
                email = user.Email,
                initials
            });
        }

        [HttpGet]
        public async Task<IActionResult> Profile()
        {
            var user = await _userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized();
            }
            return View(user);
        }

        [HttpGet]
        public IActionResult ChangePassword()
        {
            return View();
        }

        [HttpPost]
        public async Task<IActionResult> ChangePassword(ChangePasswordDTO changePasswordDTO)
        {
            if (!ModelState.IsValid)
            {
                return View(changePasswordDTO);
            }
            var user = await _userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized();
            }
            var result = await _userManager.ChangePasswordAsync(user, changePasswordDTO.CurrentPassword, changePasswordDTO.NewPassword);
            if (result.Succeeded)
            {
                await _signInManager.RefreshSignInAsync(user);
                ViewBag.Message = "Your password has been changed.";
                return View();
            }
            else
            {
                foreach (var error in result.Errors)
                {
                    ModelState.AddModelError("", error.Description);
                }
                return View(changePasswordDTO);
            }
        }

        [HttpGet]
        public async Task<IActionResult> ChangeEmail()
        {
            var user = await _userManager.GetUserAsync(User);
            if (user is null)
            {
                return Unauthorized();
            }

            return View(new ChangeEmailDTO
            {
                CurrentEmail = user.Email,
            });
        }

        [HttpPost]
        public async Task<IActionResult> ChangeEmail(ChangeEmailDTO changeEmailDTO)
        {
            var user = await _userManager.GetUserAsync(User);
            if (user == null)
            {
                return Unauthorized();
            }
            changeEmailDTO.CurrentEmail = user.Email ?? string.Empty;

            if (string.IsNullOrEmpty(changeEmailDTO.NewEmail) || !new EmailAddressAttribute().IsValid(changeEmailDTO.NewEmail))
            {
                ModelState.AddModelError("Email", "Invalid email address");
                return View(changeEmailDTO);
            }
            var existingUser = await _userManager.FindByEmailAsync(changeEmailDTO.NewEmail);
            if (existingUser != null)
            {
                ModelState.AddModelError("Email", "Email is already in use");
                return View(changeEmailDTO);
            }
            var token = await _userManager.GenerateChangeEmailTokenAsync(user, changeEmailDTO.NewEmail);
            var encodedToken = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token));

            var confirmationLink = Url.Action("ConfirmEmailChange", "Account",
                new { userId = user.Id, email = changeEmailDTO.NewEmail, token = encodedToken },
                Request.Scheme);

            try
            {
                await sender.SendEmailAsync(changeEmailDTO.NewEmail, "Confirm your email change", $"Please confirm your email change by clicking here: <a href=\"{confirmationLink}\">link</a>");
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Failed to send email change confirmation for user {UserId}.", user.Id);
                ModelState.AddModelError("Email Sending Failed", "Unable to send confirmation email right now. Please try again later.");
                return View(changeEmailDTO);
            }
            ViewBag.Message = "A confirmation link has been sent to your new email address. Please check your email to confirm the change (Check spam box).";
            return View(changeEmailDTO);
        }

        [HttpGet]
        public async Task<IActionResult> ConfirmEmailChange(string userId, string email, string token)
        {
            if (userId == null || email == null || token == null || !Guid.TryParse(userId, out var parsedUserId))
            {
                return BadRequest("Invalid user or token is expired");
            }
            var currentUser = await _userManager.GetUserAsync(User);
            if (currentUser == null || currentUser.Id != parsedUserId)
            {
                return Forbid();
            }
            var user = await _userManager.FindByIdAsync(userId);
            if (user == null)
            {
                return Unauthorized();
            }

            string decodedToken;
            try
            {
                decodedToken = Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(token));
            }
            catch (FormatException)
            {
                ModelState.AddModelError("", "Invalid or expired confirmation token.");
                return View();
            }

            var result = await _userManager.ChangeEmailAsync(user, email, decodedToken);
            if (!result.Succeeded)
            {
                foreach (var error in result.Errors)
                {
                    ModelState.AddModelError("", error.Description);
                }
                return View();
            }

            var setUserName = await _userManager.SetUserNameAsync(user, email);
            if (!setUserName.Succeeded)
            {
                foreach (var error in setUserName.Errors)
                {
                    ModelState.AddModelError("", error.Description);
                }
                return View();
            }

            await _signInManager.RefreshSignInAsync(user);
            ViewBag.Message = "Your email has been changed.";
            return View();
        }
    }
}
