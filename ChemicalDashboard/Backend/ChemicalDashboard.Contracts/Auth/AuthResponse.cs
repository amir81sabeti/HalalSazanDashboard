namespace ChemicalDashboard.Contracts.Auth;

/// <summary>
/// پاسخ موفق احراز هویت شامل توکن دسترسی و اطلاعات کاربر
/// </summary>
public sealed class AuthResponse
{
    public string AccessToken { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public UserDto User { get; set; } = new();
}
