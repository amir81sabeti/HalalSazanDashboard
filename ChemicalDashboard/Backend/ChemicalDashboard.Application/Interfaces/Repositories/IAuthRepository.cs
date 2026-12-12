namespace ChemicalDashboard.Application.Interfaces.Repositories;

/// <summary>
/// مدل رکورد کاربر در پایگاه داده
/// </summary>
public sealed class UserRecord
{
    public long Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? LastLoginAt { get; set; }
}

/// <summary>
/// مدل رکورد Refresh Token در پایگاه داده
/// </summary>
public sealed class RefreshTokenRecord
{
    public long Id { get; set; }
    public long UserId { get; set; }
    public string TokenHash { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    public string? ReplacedByTokenHash { get; set; }
}

/// <summary>
/// ریپازیتوری دسترسی به جداول کاربران و توکن‌های بازیابی
/// </summary>
public interface IAuthRepository
{
    Task<UserRecord?> GetUserByUsernameAsync(string normalizedUsername, CancellationToken cancellationToken = default);
    Task<UserRecord?> GetUserByIdAsync(long userId, CancellationToken cancellationToken = default);
    Task UpdateLastLoginAtAsync(long userId, DateTime loginTimeUtc, CancellationToken cancellationToken = default);
    Task SaveRefreshTokenAsync(long userId, string tokenHash, DateTime expiresAtUtc, CancellationToken cancellationToken = default);
    Task<RefreshTokenRecord?> GetRefreshTokenByHashAsync(string tokenHash, CancellationToken cancellationToken = default);
    Task RevokeRefreshTokenAsync(long tokenId, string? replacedByTokenHash = null, CancellationToken cancellationToken = default);
    Task RevokeAllUserRefreshTokensAsync(long userId, CancellationToken cancellationToken = default);
    Task EnsureSeedAdminAsync(string username, string password, string fullName, CancellationToken cancellationToken = default);
}
