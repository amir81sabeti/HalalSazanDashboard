using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using ChemicalDashboard.Application.Interfaces.Repositories;
using ChemicalDashboard.Application.Interfaces.Services;
using ChemicalDashboard.Contracts.Auth;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace ChemicalDashboard.Api.Services;

/// <summary>
/// تنظیمات پیکربندی JWT از فایل تنظیمات یا متغیرهای محیطی
/// </summary>
public sealed class JwtSettings
{
    public string SecretKey { get; set; } = string.Empty;
    public string Issuer { get; set; } = "ChemicalDashboard.Api";
    public string Audience { get; set; } = "ChemicalDashboard.Client";
    public int AccessTokenExpirationMinutes { get; set; } = 15;
    public int RefreshTokenExpirationDays { get; set; } = 7;
    public int RememberMeRefreshTokenExpirationDays { get; set; } = 30;
}

/// <summary>
/// سرویس پیاده‌سازی احراز هویت، تولید JWT و چرخش Refresh Token
/// </summary>
public sealed class AuthService : IAuthService
{
    private readonly IAuthRepository _authRepository;
    private readonly JwtSettings _jwtSettings;
    private readonly ILogger<AuthService> _logger;

    public AuthService(
        IAuthRepository authRepository,
        IOptions<JwtSettings> jwtOptions,
        ILogger<AuthService> logger)
    {
        _authRepository = authRepository;
        _jwtSettings = jwtOptions.Value;
        _logger = logger;
    }

    public async Task<AuthResult> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default)
    {
        var normalizedUsername = request.Username.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(normalizedUsername) || string.IsNullOrEmpty(request.Password))
        {
            return new AuthResult
            {
                Succeeded = false,
                StatusCode = StatusCodes.Status400BadRequest,
                ErrorMessage = "نام کاربری و کلمه عبور الزامی هستند."
            };
        }

        var user = await _authRepository.GetUserByUsernameAsync(normalizedUsername, cancellationToken);
        if (user is null || !string.Equals(user.Password, request.Password, StringComparison.Ordinal))
        {
            _logger.LogWarning("تلاش ناموفق برای ورود با نام کاربری {Username}", normalizedUsername);
            return new AuthResult
            {
                Succeeded = false,
                StatusCode = StatusCodes.Status401Unauthorized,
                ErrorMessage = "نام کاربری یا کلمه عبور اشتباه است."
            };
        }

        if (!user.IsActive)
        {
            _logger.LogWarning("تلاش ورود برای حساب غیرفعال {Username}", normalizedUsername);
            return new AuthResult
            {
                Succeeded = false,
                StatusCode = StatusCodes.Status403Forbidden,
                ErrorMessage = "حساب کاربری شما غیرفعال است. لطفاً با مدیر سیستم تماس بگیرید."
            };
        }

        var now = DateTime.UtcNow;
        await _authRepository.UpdateLastLoginAtAsync(user.Id, now, cancellationToken);
        user.LastLoginAt = now;

        return await IssueTokensForUserAsync(user, request.RememberMe, cancellationToken);
    }

    public async Task<AuthResult> RefreshAsync(string? refreshToken, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            return new AuthResult
            {
                Succeeded = false,
                StatusCode = StatusCodes.Status401Unauthorized,
                ErrorMessage = "توکن بازیابی یافت نشد."
            };
        }

        var tokenHash = HashToken(refreshToken);
        var storedToken = await _authRepository.GetRefreshTokenByHashAsync(tokenHash, cancellationToken);

        if (storedToken is null)
        {
            return new AuthResult
            {
                Succeeded = false,
                StatusCode = StatusCodes.Status401Unauthorized,
                ErrorMessage = "توکن بازیابی نامعتبر است."
            };
        }

        if (storedToken.RevokedAt is not null)
        {
            // شناسایی استفاده مجدد از توکن باطل‌شده: ابطال تمام نشست‌های کاربر
            await _authRepository.RevokeAllUserRefreshTokensAsync(storedToken.UserId, cancellationToken);
            _logger.LogWarning("استفاده مجدد از Refresh Token باطل‌شده برای کاربر {UserId}", storedToken.UserId);
            return new AuthResult
            {
                Succeeded = false,
                StatusCode = StatusCodes.Status401Unauthorized,
                ErrorMessage = "نشست شما به دلایل امنیتی منقضی شده است. لطفاً مجدداً وارد شوید."
            };
        }

        if (storedToken.ExpiresAt <= DateTime.UtcNow)
        {
            return new AuthResult
            {
                Succeeded = false,
                StatusCode = StatusCodes.Status401Unauthorized,
                ErrorMessage = "نشست شما منقضی شده است. لطفاً مجدداً وارد شوید."
            };
        }

        var user = await _authRepository.GetUserByIdAsync(storedToken.UserId, cancellationToken);
        if (user is null || !user.IsActive)
        {
            await _authRepository.RevokeRefreshTokenAsync(storedToken.Id, null, cancellationToken);
            return new AuthResult
            {
                Succeeded = false,
                StatusCode = StatusCodes.Status401Unauthorized,
                ErrorMessage = "حساب کاربری معتبر نیست یا غیرفعال شده است."
            };
        }

        var rememberMe = (storedToken.ExpiresAt - storedToken.CreatedAt).TotalDays > _jwtSettings.RefreshTokenExpirationDays + 1;
        var result = await IssueTokensForUserAsync(user, rememberMe, cancellationToken);

        if (result.RefreshToken is not null)
        {
            await _authRepository.RevokeRefreshTokenAsync(storedToken.Id, HashToken(result.RefreshToken), cancellationToken);
        }

        return result;
    }

    public async Task LogoutAsync(string? refreshToken, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            return;
        }

        var tokenHash = HashToken(refreshToken);
        var storedToken = await _authRepository.GetRefreshTokenByHashAsync(tokenHash, cancellationToken);
        if (storedToken is not null && storedToken.RevokedAt is null)
        {
            await _authRepository.RevokeRefreshTokenAsync(storedToken.Id, null, cancellationToken);
        }
    }

    public async Task<UserDto?> GetCurrentUserAsync(long userId, CancellationToken cancellationToken = default)
    {
        var user = await _authRepository.GetUserByIdAsync(userId, cancellationToken);
        if (user is null || !user.IsActive)
        {
            return null;
        }

        return MapToUserDto(user);
    }

    private async Task<AuthResult> IssueTokensForUserAsync(UserRecord user, bool rememberMe, CancellationToken cancellationToken)
    {
        var (accessToken, accessTokenExpiresAt) = GenerateAccessToken(user);
        var refreshToken = GenerateSecureRefreshToken();
        var refreshDays = rememberMe
            ? _jwtSettings.RememberMeRefreshTokenExpirationDays
            : _jwtSettings.RefreshTokenExpirationDays;
        var refreshTokenExpiresAt = DateTime.UtcNow.AddDays(refreshDays);

        await _authRepository.SaveRefreshTokenAsync(user.Id, HashToken(refreshToken), refreshTokenExpiresAt, cancellationToken);

        return new AuthResult
        {
            Succeeded = true,
            StatusCode = StatusCodes.Status200OK,
            RefreshToken = refreshToken,
            RefreshTokenExpiresAt = refreshTokenExpiresAt,
            Response = new AuthResponse
            {
                AccessToken = accessToken,
                ExpiresAt = accessTokenExpiresAt,
                User = MapToUserDto(user)
            }
        };
    }

    private (string Token, DateTime ExpiresAt) GenerateAccessToken(UserRecord user)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwtSettings.SecretKey));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var expiresAt = DateTime.UtcNow.AddMinutes(_jwtSettings.AccessTokenExpirationMinutes);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.Username),
            new(ClaimTypes.Role, user.Role),
            new("fullName", user.FullName),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        var token = new JwtSecurityToken(
            issuer: _jwtSettings.Issuer,
            audience: _jwtSettings.Audience,
            claims: claims,
            notBefore: DateTime.UtcNow,
            expires: expiresAt,
            signingCredentials: credentials);

        return (new JwtSecurityTokenHandler().WriteToken(token), expiresAt);
    }

    private static string GenerateSecureRefreshToken()
    {
        var randomBytes = RandomNumberGenerator.GetBytes(64);
        return Convert.ToBase64String(randomBytes)
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');
    }

    private static string HashToken(string token)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(token));
        return Convert.ToBase64String(bytes);
    }

    private static UserDto MapToUserDto(UserRecord user) => new()
    {
        Id = user.Id,
        Username = user.Username,
        FullName = user.FullName,
        Role = user.Role,
        IsActive = user.IsActive,
        LastLoginAt = user.LastLoginAt
    };
}
