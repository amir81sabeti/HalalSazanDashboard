using System.Text;
using System.Threading.RateLimiting;
using ChemicalDashboard.Api.Middleware;
using ChemicalDashboard.Api.Realtime;
using ChemicalDashboard.Api.Services;
using ChemicalDashboard.Application;
using ChemicalDashboard.Application.Interfaces.Repositories;
using ChemicalDashboard.Application.Interfaces.Services;
using ChemicalDashboard.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

// =========================================================================
// ۱. ثبت سرویس‌ها در کانتینر تزریق وابستگی (Dependency Injection)
// =========================================================================

// ثبت کنترلرهای وب API جهت شناسایی کلیه اندپوینت‌ها
builder.Services.AddControllers();

// ثبت سرویس‌های ارتباط زنده و بلادرنگ سیگنال‌آر (SignalR)
builder.Services.AddSignalR();
builder.Services.AddSingleton<IProductionRealtimeNotifier, ProductionRealtimeNotifier>();

// ثبت دیده‌بان پس‌زمینه پایگاه داده جهت شناسایی خودکار رکوردهای جدید و ارسال نبض زنده به داشبوردها
builder.Services.AddHostedService<DatabaseChangeMonitorService>();

// پیکربندی CORS برای اتصال امن فرانت‌اند در محیط توسعه
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins("http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// پیکربندی مستندسازی OpenAPI و رابط گرافیکی Swagger UI
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Chemical Dashboard API - سیستم پایش تولید اتیل استات",
        Version = "v1",
        Description = "API معماری پایه داشبورد صن عتی تولید اتیل استات (شامل اندپوینت‌های تستی دیتابیس و بررسی سلامت سرویس)"
    });
});

// ثبت سرویس‌های فشرده‌سازی خودکار خروجی‌ها (Gzip/Brotli) جهت کاهش ۹۰ درصدی حجم تبادل داده
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
});

// ثبت سرویس‌های لایه اپلیکیشن (Application Layer)
builder.Services.AddApplicationServices();

// ثبت سرویس‌های لایه زیرساخت (Infrastructure Layer) شامل ارتباط با دیتابیس و ریپازیتوری‌ها
builder.Services.AddInfrastructureServices(builder.Configuration);

// پیکربندی تنظیمات JWT و احراز هویت
var jwtSection = builder.Configuration.GetSection("Jwt");
var jwtSettings = jwtSection.Get<JwtSettings>() ?? new JwtSettings();
if (string.IsNullOrWhiteSpace(jwtSettings.SecretKey))
{
    if (builder.Environment.IsDevelopment())
    {
        jwtSettings.SecretKey = "DevOnly_ChemicalDashboard_SuperSecretKey_ChangeInProduction_2026!";
    }
    else
    {
        throw new InvalidOperationException("Jwt:SecretKey must be configured via environment variables in production.");
    }
}

builder.Services.Configure<JwtSettings>(options =>
{
    options.SecretKey = jwtSettings.SecretKey;
    options.Issuer = jwtSettings.Issuer;
    options.Audience = jwtSettings.Audience;
    options.AccessTokenExpirationMinutes = jwtSettings.AccessTokenExpirationMinutes;
    options.RefreshTokenExpirationDays = jwtSettings.RefreshTokenExpirationDays;
    options.RememberMeRefreshTokenExpirationDays = jwtSettings.RememberMeRefreshTokenExpirationDays;
});

builder.Services.AddScoped<IAuthService, AuthService>();

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = false,
        ValidateIssuerSigningKey = true,
        ValidIssuer = jwtSettings.Issuer,
        ValidAudience = jwtSettings.Audience,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings.SecretKey)),
        ClockSkew = TimeSpan.Zero
    };
});

builder.Services.AddAuthorization();

// محدودسازی نرخ درخواست‌های ورود برای جلوگیری از حملات Brute Force
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("AuthLoginPolicy", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

var app = builder.Build();

// ایجاد کاربر مدیر اولیه در صورت تنظیم متغیرهای محیطی
var bootstrapUsername = builder.Configuration["AdminBootstrap:Username"] ?? Environment.GetEnvironmentVariable("ADMIN_BOOTSTRAP_USERNAME");
var bootstrapPassword = builder.Configuration["AdminBootstrap:Password"] ?? Environment.GetEnvironmentVariable("ADMIN_BOOTSTRAP_PASSWORD");
var bootstrapFullName = builder.Configuration["AdminBootstrap:FullName"] ?? Environment.GetEnvironmentVariable("ADMIN_BOOTSTRAP_FULLNAME") ?? "مدیر سیستم";
if (!string.IsNullOrWhiteSpace(bootstrapUsername) && !string.IsNullOrWhiteSpace(bootstrapPassword))
{
    using var scope = app.Services.CreateScope();
    var authRepo = scope.ServiceProvider.GetRequiredService<IAuthRepository>();
    await authRepo.EnsureSeedAdminAsync(bootstrapUsername, bootstrapPassword, bootstrapFullName);
}

// =========================================================================
// ۲. پیکربندی پایپ‌لاین درخواست‌های HTTP (Middleware Pipeline)
// =========================================================================

// فعال‌سازی فشرده‌سازی بلادرنگ پاسخ‌ها
app.UseResponseCompression();

// فعال‌سازی میدل‌ویر مدیریت متمرکز خطاها برای جلوگیری از افشای جزییات داخلی به کلاینت
app.UseMiddleware<ExceptionHandlingMiddleware>();

// فعال‌سازی رابط گرافیکی Swagger UI در محیط توسعه (Development)
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "Chemical Dashboard API v1");
        c.RoutePrefix = "swagger";
        c.DocumentTitle = "Chemical Dashboard API - Swagger UI";
        // نمایش زمان پاسخ هر درخواست و عمق مدل‌ها
        c.DisplayRequestDuration();
        c.DefaultModelsExpandDepth(1);
    });

    // باز کردن خودکار تب فرانت‌اند در کنار تب سواگر موقع استارت در ویژوال استودیو
    app.Lifetime.ApplicationStarted.Register(() =>
    {
        _ = Task.Run(async () =>
        {
            await Task.Delay(700);
            try
            {
                var baseUrl = app.Urls.FirstOrDefault(u => u.StartsWith("https://"))
                           ?? app.Urls.FirstOrDefault()
                           ?? "https://localhost:7061";

                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo
                {
                    FileName = baseUrl,
                    UseShellExecute = true
                });
            }
            catch
            {
                // نادیده گرفتن خطا در محیط‌های فاقد رابط گرافیکی
            }
        });
    });
}

// فعال‌سازی سرویس‌دهی فایل‌های استاتیک فرانت‌اند کامپایل شده در wwwroot با هدرهای کش دائمی مرورگر
app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        var path = ctx.File.Name;
        if (ctx.Context.Request.Path.StartsWithSegments("/assets") || path.EndsWith(".woff") || path.EndsWith(".woff2"))
        {
            ctx.Context.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        }
        else
        {
            ctx.Context.Response.Headers.CacheControl = "public, max-age=3600";
        }
    }
});

// فعال‌سازی سیاست CORS جهت برقراری ارتباط با رابط کاربری در محیط توسعه مستقل
app.UseCors("AllowFrontend");

// فعال‌سازی محدودکننده نرخ درخواست و احراز هویت JWT
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

// تغییر مسیر درخواست‌های HTTP به HTTPS (در محیط عملیاتی)
// app.UseHttpsRedirection();

// مسیریابی و نگاشت کنترلرها
app.MapControllers();

// نگاشت هاب سیگنال‌آر برای ارتباط بلادرنگ داشبورد
app.MapHub<ProductionHub>("/hubs/production");

// هدایت تمام درخواست‌های غیر از API به صفحه اصلی فرانت‌اند (پشتیبانی کامل از React Router)
app.MapFallbackToFile("index.html");

// اجرای برنامه
app.Run();
