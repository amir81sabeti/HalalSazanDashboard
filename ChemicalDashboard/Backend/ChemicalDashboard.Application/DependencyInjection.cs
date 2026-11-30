using ChemicalDashboard.Application.Interfaces.Services;
using ChemicalDashboard.Application.Services;
using Microsoft.Extensions.DependencyInjection;

namespace ChemicalDashboard.Application;

/// <summary>
/// متدهای الحاقی (Extension Methods) جهت ثبت سرویس‌های لایه Application در کانتینر DI
/// </summary>
public static class DependencyInjection
{
    /// <summary>
    /// ثبت سرویس‌های لایه اپلیکیشن با طول عمر Scoped
    /// </summary>
    /// <param name="services">مجموعه سرویس‌های برنامه</param>
    /// <returns>مجموعه سرویس‌ها جهت زنجیره‌سازی</returns>
    public static IServiceCollection AddApplicationServices(this IServiceCollection services)
    {
        // ثبت کش حافظه با کارایی فوق‌العاده بالا جهت پاسخ‌دهی آنی به فیلترها (MemoryCache)
        services.AddMemoryCache();

        // ثبت سرویس تست با طول عمر Scoped (به ازای هر درخواست HTTP)
        services.AddScoped<ITestService, TestService>();
        services.AddScoped<IProcessChartService, ProcessChartService>();
        services.AddScoped<IExcelReportService, ExcelReportService>();
        services.AddScoped<IGoldenBatchService, GoldenBatchService>();

        return services;
    }
}
