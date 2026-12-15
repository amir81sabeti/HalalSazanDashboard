using System.ComponentModel.DataAnnotations;

namespace ChemicalDashboard.Contracts.Auth;

/// <summary>
/// مدل درخواست ورود کاربر به سامانه
/// </summary>
public sealed class LoginRequest
{
    [Required(ErrorMessage = "نام کاربری الزامی است.")]
    [MaxLength(100, ErrorMessage = "نام کاربری نباید بیش از ۱۰۰ کاراکتر باشد.")]
    public string Username { get; set; } = string.Empty;

    [Required(ErrorMessage = "کلمه عبور الزامی است.")]
    [MaxLength(500, ErrorMessage = "کلمه عبور نامعتبر است.")]
    public string Password { get; set; } = string.Empty;

    public bool RememberMe { get; set; }
}
