using ChemicalDashboard.Application.Common;
using ChemicalDashboard.Application.Interfaces.Repositories;
using ChemicalDashboard.Application.Interfaces.Services;
using ChemicalDashboard.Contracts.Chart;
using ChemicalDashboard.Contracts.ExcelReport;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace ChemicalDashboard.Application.Services;

public sealed class ExcelReportService : IExcelReportService
{
    private readonly IExcelReportRepository _repository;
    private readonly IMemoryCache _cache;
    private readonly ILogger<ExcelReportService> _logger;

    public ExcelReportService(
        IExcelReportRepository repository,
        IMemoryCache cache,
        ILogger<ExcelReportService> logger)
    {
        _repository = repository ?? throw new ArgumentNullException(nameof(repository));
        _cache = cache ?? throw new ArgumentNullException(nameof(cache));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    private (DateTime? fromDate, DateTime? toDate) ResolveDates(ChartFilterRequestDto filter)
    {
        var fromDate = filter.FromDate;
        if (!string.IsNullOrWhiteSpace(filter.FromDateShamsi))
        {
            fromDate = PersianDateHelper.ToGregorianDateTime(filter.FromDateShamsi) ?? fromDate;
        }

        var toDate = filter.ToDate;
        if (!string.IsNullOrWhiteSpace(filter.ToDateShamsi))
        {
            toDate = PersianDateHelper.ToGregorianDateTime(filter.ToDateShamsi) ?? toDate;
        }

        return (fromDate, toDate);
    }

    public async Task<ExcelTahmasbiSummaryDto> GetTahmasbiReportAsync(ChartFilterRequestDto filter, CancellationToken cancellationToken = default)
    {
        var cacheKey = $"excel_tahmasbi_{filter.ReactorId}_{filter.BatchId}_{filter.BatchIds}_{filter.BatchNumbers}_{filter.Year}_{filter.Month}_{filter.Months}_{filter.FromDateShamsi}_{filter.ToDateShamsi}";
        if (_cache.TryGetValue(cacheKey, out ExcelTahmasbiSummaryDto? cached) && cached != null)
        {
            return cached;
        }

        var (fromDate, toDate) = ResolveDates(filter);
        _logger.LogInformation("دریافت گزارش خلاصه طهماسبی از سرور: Reactor={Reactor}, Batch={Batch}, BatchIds={BatchIds}, BatchNumbers={BatchNumbers}, Year={Year}, Month={Month}, Months={Months}",
            filter.ReactorId, filter.BatchId, filter.BatchIds, filter.BatchNumbers, filter.Year, filter.Month, filter.Months);

        var report = await _repository.GetTahmasbiReportAsync(
            filter.ReactorId, filter.BatchId, filter.BatchIds, filter.BatchNumbers, filter.Year, filter.Month, filter.Months, fromDate, toDate, cancellationToken);

        // محاسبه نرخ‌های جریان (L/h) مطابق فرمول‌های دقیق اکسل:
        decimal inOpAlcohol = report.AlcoholInjectHours > 0 ? Math.Round(report.TotalAlcoholLiter / report.AlcoholInjectHours, 2) : 0m;
        decimal overallAlcohol = report.NetProductionHours > 0 ? Math.Round(report.TotalAlcoholLiter / report.NetProductionHours, 2) : 0m;

        decimal inOpAcid = report.AcidInjectHours <= 1.0m 
            ? report.TotalAcidKg 
            : Math.Round(report.TotalAcidKg / report.AcidInjectHours, 2);
        decimal overallAcid = report.NetProductionHours > 0 ? Math.Round(report.TotalAcidKg / report.NetProductionHours, 2) : 0m;

        decimal inOpProd = report.ProductHours > 0 ? Math.Round(report.TotalProductAmount / report.ProductHours, 2) : 0m;
        decimal overallProd = report.NetProductionHours > 0 ? Math.Round(report.TotalProductAmount / report.NetProductionHours, 2) : 0m;

        decimal inOpWater = report.WaterDrainHours > 0 ? Math.Round(report.TotalWaterAmount / report.WaterDrainHours, 2) : 0m;
        decimal overallWater = report.NetProductionHours > 0 ? Math.Round(report.TotalWaterAmount / report.NetProductionHours, 2) : 0m;

        report.FlowRates = new List<ExcelFlowRateItemDto>
        {
            new() { Name = "الکل ورودی", InOperationRate = inOpAlcohol, OverallRate = overallAlcohol, Unit = "L/h" },
            new() { Name = "اسید ورودی", InOperationRate = inOpAcid, OverallRate = overallAcid, Unit = "L/h" },
            new() { Name = "آیزوتروپ خروجی", InOperationRate = inOpProd, OverallRate = overallProd, Unit = "L/h" },
            new() { Name = "آب خروجی", InOperationRate = inOpWater, OverallRate = overallWater, Unit = "L/h" }
        };

        _cache.Set(cacheKey, report, TimeSpan.FromSeconds(30));
        return report;
    }

    public async Task<IReadOnlyList<ExcelMonthlyProductionItemDto>> GetMonthlyProductionReportAsync(ChartFilterRequestDto filter, int? year, CancellationToken cancellationToken = default)
    {
        int? effectiveYear = year ?? filter.Year;
        var (fromDate, toDate) = ResolveDates(filter);
        var cacheKey = $"excel_monthly_{filter.ReactorId}_{filter.BatchId}_{filter.BatchIds}_{filter.BatchNumbers}_{effectiveYear}_{filter.Month}_{filter.Months}_{filter.FromDateShamsi}_{filter.ToDateShamsi}";
        if (_cache.TryGetValue(cacheKey, out IReadOnlyList<ExcelMonthlyProductionItemDto>? cached) && cached != null)
        {
            return cached;
        }

        _logger.LogInformation("دریافت گزارش تولید در ماه: Reactor={Reactor}, Batch={Batch}, Year={Year}, Month={Month}, Months={Months}", filter.ReactorId, filter.BatchId, effectiveYear, filter.Month, filter.Months);
        var result = await _repository.GetMonthlyProductionReportAsync(
            filter.ReactorId, filter.BatchId, filter.BatchIds, filter.BatchNumbers, effectiveYear, filter.Month, filter.Months, fromDate, toDate, cancellationToken);

        _cache.Set(cacheKey, result, TimeSpan.FromSeconds(30));
        return result;
    }

    public async Task<IReadOnlyList<ExcelQualityStabilityItemDto>> GetQualityStabilityReportAsync(ChartFilterRequestDto filter, CancellationToken cancellationToken = default)
    {
        var cacheKey = $"excel_quality_{filter.ReactorId}_{filter.BatchId}_{filter.BatchIds}_{filter.BatchNumbers}_{filter.Year}_{filter.Month}_{filter.Months}_{filter.FromDateShamsi}_{filter.ToDateShamsi}";
        if (_cache.TryGetValue(cacheKey, out IReadOnlyList<ExcelQualityStabilityItemDto>? cached) && cached != null)
        {
            return cached;
        }

        var (fromDate, toDate) = ResolveDates(filter);
        _logger.LogInformation("دریافت گزارش پایداری کیفی: Reactor={Reactor}, Batch={Batch}, Year={Year}, Month={Month}, Months={Months}", filter.ReactorId, filter.BatchId, filter.Year, filter.Month, filter.Months);
        var result = await _repository.GetQualityStabilityReportAsync(
            filter.ReactorId, filter.BatchId, filter.BatchIds, filter.BatchNumbers, filter.Year, filter.Month, filter.Months, fromDate, toDate, cancellationToken);

        _cache.Set(cacheKey, result, TimeSpan.FromSeconds(30));
        return result;
    }

    public async Task<ExcelBreakdownReportDto> GetBreakdownReportAsync(ChartFilterRequestDto filter, CancellationToken cancellationToken = default)
    {
        var (fromDate, toDate) = ResolveDates(filter);
        var cacheKey = $"excel_breakdown_{filter.ReactorId}_{filter.BatchId}_{filter.BatchIds}_{filter.BatchNumbers}_{filter.Year}_{filter.Months}_{filter.FromDateShamsi}_{filter.ToDateShamsi}";
        if (_cache.TryGetValue(cacheKey, out ExcelBreakdownReportDto? cached) && cached != null)
        {
            return cached;
        }

        _logger.LogInformation("دریافت گزارش توقفات: Reactor={Reactor}, Batch={Batch}, BatchIds={BatchIds}, BatchNumbers={BatchNumbers}, Year={Year}, Months={Months}",
            filter.ReactorId, filter.BatchId, filter.BatchIds, filter.BatchNumbers, filter.Year, filter.Months);
        var result = await _repository.GetBreakdownReportAsync(filter.ReactorId, filter.BatchId, filter.BatchIds, filter.BatchNumbers, filter.Year, filter.Months, fromDate, toDate, cancellationToken);

        _cache.Set(cacheKey, result, TimeSpan.FromSeconds(30));
        return result;
    }

    public async Task<IReadOnlyList<ExcelReactorComparisonDto>> GetReactorComparisonReportAsync(int? year, CancellationToken cancellationToken = default)
    {
        var cacheKey = $"excel_reactors_{year}";
        if (_cache.TryGetValue(cacheKey, out IReadOnlyList<ExcelReactorComparisonDto>? cached) && cached != null)
        {
            return cached;
        }

        _logger.LogInformation("دریافت گزارش مقایسه رآکتورها: Year={Year}", year);
        var result = await _repository.GetReactorComparisonReportAsync(year, cancellationToken);

        _cache.Set(cacheKey, result, TimeSpan.FromSeconds(60));
        return result;
    }

    public async Task<IReadOnlyList<ExcelMassBalanceItemDto>> GetMassBalanceReportAsync(ChartFilterRequestDto filter, CancellationToken cancellationToken = default)
    {
        var (fromDate, toDate) = ResolveDates(filter);
        var cacheKey = $"excel_massbalance_{filter.ReactorId}_{filter.BatchId}_{filter.BatchIds}_{filter.BatchNumbers}_{filter.Year}_{filter.Month}_{filter.Months}_{filter.FromDateShamsi}_{filter.ToDateShamsi}";
        if (_cache.TryGetValue(cacheKey, out IReadOnlyList<ExcelMassBalanceItemDto>? cached) && cached != null)
        {
            return cached;
        }

        _logger.LogInformation("دریافت موازنه جرم: Reactor={Reactor}, Batch={Batch}, Year={Year}, Months={Months}", filter.ReactorId, filter.BatchId, filter.Year, filter.Months);
        var result = await _repository.GetMassBalanceReportAsync(
            filter.ReactorId, filter.BatchId, filter.BatchIds, filter.BatchNumbers, filter.Year, filter.Month, filter.Months, fromDate, toDate, cancellationToken);

        _cache.Set(cacheKey, result, TimeSpan.FromSeconds(30));
        return result;
    }

    public async Task<ExcelRawLogsPagedResultDto> GetRawLogsAsync(ChartFilterRequestDto filter, string? search, int pageIndex, int pageSize, CancellationToken cancellationToken = default)
    {
        var (fromDate, toDate) = ResolveDates(filter);
        var cacheKey = $"excel_rawlogs_{filter.ReactorId}_{filter.BatchId}_{filter.BatchIds}_{filter.BatchNumbers}_{filter.Year}_{filter.Month}_{filter.Months}_{filter.FromDateShamsi}_{filter.ToDateShamsi}_{search}_{pageIndex}_{pageSize}";
        if (_cache.TryGetValue(cacheKey, out ExcelRawLogsPagedResultDto? cached) && cached != null)
        {
            return cached;
        }

        _logger.LogInformation("دریافت لاگ‌های خام پایگاه داده: PageIndex={PageIndex}, PageSize={PageSize}", pageIndex, pageSize);
        var result = await _repository.GetRawLogsAsync(
            filter.ReactorId, filter.BatchId, filter.BatchIds, filter.BatchNumbers, filter.Year, filter.Month, filter.Months, fromDate, toDate, search, pageIndex, pageSize, cancellationToken);

        _cache.Set(cacheKey, result, TimeSpan.FromSeconds(15));
        return result;
    }

    public async Task<ExcelFilterOptionsDto> GetFilterOptionsAsync(int? reactorId, int? year, string? months, string? batchNumbers, CancellationToken cancellationToken = default)
    {
        var cacheKey = $"excel_filter_opts_{reactorId}_{year}_{months}_{batchNumbers}";
        if (_cache.TryGetValue(cacheKey, out ExcelFilterOptionsDto? cached) && cached != null)
        {
            return cached;
        }

        var result = await _repository.GetFilterOptionsAsync(reactorId, year, months, batchNumbers, cancellationToken);
        _cache.Set(cacheKey, result, TimeSpan.FromSeconds(60));
        return result;
    }
}
