namespace ChemicalDashboard.Contracts.Auth;

/// <summary>
/// اطلاعات عمومی کاربر بدون افشای داده‌های حساس
/// </summary>
public sealed class UserDto
{
    public long Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public DateTime? LastLoginAt { get; set; }
}
