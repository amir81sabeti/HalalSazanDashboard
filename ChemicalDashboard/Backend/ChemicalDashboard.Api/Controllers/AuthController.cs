using System.Security.Claims;
using ChemicalDashboard.Application.Interfaces.Services;
using ChemicalDashboard.Contracts.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ChemicalDashboard.Api.Controllers;

/// <summary>
/// کنترلر مدیریت احراز هویت کاربران (ورود، تمدید توکن، خروج و اطلاعات کاربر جاری)
/// </summary>
[ApiController]
[Route("api/auth")]
public sealed class AuthController : ControllerBase
{
    private const string RefreshTokenCookieName = "cd_refresh_token";
    private readonly IAuthService _authService;
    private readonly IWebHostEnvironment _environment;

    public AuthController(IAuthService authService, IWebHostEnvironment environment)
    {
        _authService = authService;
        _environment = environment;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("AuthLoginPolicy")]
    [ProducesResponseType(typeof(AuthResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(new { message = "اطلاعات ورودی نامعتبر است." });
        }

        var result = await _authService.LoginAsync(request, cancellationToken);
        if (!result.Succeeded || result.Response is null)
        {
            return StatusCode(result.StatusCode, new { message = result.ErrorMessage });
        }

        if (!string.IsNullOrEmpty(result.RefreshToken) && result.RefreshTokenExpiresAt.HasValue)
        {
            SetRefreshTokenCookie(result.RefreshToken, result.RefreshTokenExpiresAt.Value);
        }

        return Ok(result.Response);
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(AuthResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Refresh(CancellationToken cancellationToken)
    {
        var refreshToken = Request.Cookies[RefreshTokenCookieName];
        var result = await _authService.RefreshAsync(refreshToken, cancellationToken);

        if (!result.Succeeded || result.Response is null)
        {
            ClearRefreshTokenCookie();
            return StatusCode(result.StatusCode, new { message = result.ErrorMessage });
        }

        if (!string.IsNullOrEmpty(result.RefreshToken) && result.RefreshTokenExpiresAt.HasValue)
        {
            SetRefreshTokenCookie(result.RefreshToken, result.RefreshTokenExpiresAt.Value);
        }

        return Ok(result.Response);
    }

    [HttpPost("logout")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> Logout(CancellationToken cancellationToken)
    {
        var refreshToken = Request.Cookies[RefreshTokenCookieName];
        await _authService.LogoutAsync(refreshToken, cancellationToken);
        ClearRefreshTokenCookie();
        return Ok(new { message = "خروج با موفقیت انجام شد." });
    }

    [HttpGet("me")]
    [Authorize]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Me(CancellationToken cancellationToken)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!long.TryParse(userIdClaim, out var userId))
        {
            return Unauthorized(new { message = "هویت کاربر قابل شناسایی نیست." });
        }

        var user = await _authService.GetCurrentUserAsync(userId, cancellationToken);
        if (user is null)
        {
            return Unauthorized(new { message = "کاربر یافت نشد یا غیرفعال است." });
        }

        return Ok(user);
    }

    private void SetRefreshTokenCookie(string token, DateTime expiresAtUtc)
    {
        var isHttps = Request.IsHttps || !_environment.IsDevelopment();
        Response.Cookies.Append(RefreshTokenCookieName, token, new CookieOptions
        {
            HttpOnly = true,
            Secure = isHttps,
            SameSite = SameSiteMode.Lax,
            Expires = new DateTimeOffset(expiresAtUtc, TimeSpan.Zero),
            Path = "/api/auth"
        });
    }

    private void ClearRefreshTokenCookie()
    {
        var isHttps = Request.IsHttps || !_environment.IsDevelopment();
        Response.Cookies.Delete(RefreshTokenCookieName, new CookieOptions
        {
            HttpOnly = true,
            Secure = isHttps,
            SameSite = SameSiteMode.Lax,
            Path = "/api/auth"
        });
    }
}
