using ChemicalDashboard.Contracts.Auth;

namespace ChemicalDashboard.Application.Interfaces.Services;

/// <summary>
/// نتیجه عملیات ورود یا تازه‌سازی توکن شامل پاسخ عمومی و توکن بازیابی برای کوکی HttpOnly
/// </summary>
public sealed class AuthResult
{
    public bool Succeeded { get; init; }
    public string? ErrorMessage { get; init; }
    public int StatusCode { get; init; } = 200;
    public AuthResponse? Response { get; init; }
    public string? RefreshToken { get; init; }
    public DateTime? RefreshTokenExpiresAt { get; init; }
}

/// <summary>
/// سرویس احراز هویت و مدیریت توکن‌های JWT و Refresh Token
/// </summary>
public interface IAuthService
{
    Task<AuthResult> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default);
    Task<AuthResult> RefreshAsync(string? refreshToken, CancellationToken cancellationToken = default);
    Task LogoutAsync(string? refreshToken, CancellationToken cancellationToken = default);
    Task<UserDto?> GetCurrentUserAsync(long userId, CancellationToken cancellationToken = default);
}
