using ChemicalDashboard.Application.Common;
using ChemicalDashboard.Application.Interfaces.Repositories;
using ChemicalDashboard.Application.Interfaces.Services;
using ChemicalDashboard.Contracts.Chart;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace ChemicalDashboard.Application.Services;

/// <summary>
/// پیاده‌سازی لایه سرویس نمودارهای داینامیک فرآیند مجهز به کش حافظه بسیار سریع (Ultra-Low Latency)
/// </summary>
public sealed class ProcessChartService : IProcessChartService
{
    private readonly IProcessChartRepository _chartRepository;
    private readonly IMemoryCache _cache;
    private readonly ILogger<ProcessChartService> _logger;

    public ProcessChartService(
        IProcessChartRepository chartRepository,
        IMemoryCache cache,
        ILogger<ProcessChartService> logger)
    {
        _chartRepository = chartRepository ?? throw new ArgumentNullException(nameof(chartRepository));
        _cache = cache ?? throw new ArgumentNullException(nameof(cache));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    public async Task<IReadOnlyList<BatchFilterItemDto>> GetBatchesForFilterAsync(int? reactorId, CancellationToken cancellationToken = default)
    {
        var cacheKey = $"batches_{reactorId ?? 0}";
        if (_cache.TryGetValue(cacheKey, out IReadOnlyList<BatchFilterItemDto>? cached) && cached != null)
        {
            return cached;
        }

        _logger.LogInformation("دریافت لیست بچ‌ها برای فیلتر با شناسه راکتور {ReactorId}", reactorId);
        var batches = await _chartRepository.GetBatchesForFilterAsync(reactorId, cancellationToken);

        foreach (var b in batches)
        {
            b.StartDateShamsi = PersianDateHelper.ToShamsiDateString(b.StartDate);
            b.EndDateShamsi = PersianDateHelper.ToShamsiDateString(b.EndDate);
        }

        // مرتب‌سازی نزولی بر اساس تاریخ بچ (جدیدترین سال و تاریخ ابتدا، مثلاً ۱۴۰۵ سپس ۱۴۰۴ و...)
        var sortedBatches = batches
            .OrderByDescending(b => b.StartDate ?? b.EndDate ?? DateTime.MinValue)
            .ThenByDescending(b => b.BatchId)
            .ToList();

        _cache.Set(cacheKey, (IReadOnlyList<BatchFilterItemDto>)sortedBatches, TimeSpan.FromSeconds(60));
        return sortedBatches;
    }

    public async Task<IReadOnlyList<ProcessChartPointDto>> GetChartDataAsync(ChartFilterRequestDto filter, CancellationToken cancellationToken = default)
    {
        var cacheKey = $"chart_data_{filter.ReactorId}_{filter.BatchId}_{filter.FromDateShamsi}_{filter.ToDateShamsi}";
        if (_cache.TryGetValue(cacheKey, out IReadOnlyList<ProcessChartPointDto>? cached) && cached != null)
        {
            return cached;
        }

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

        _logger.LogInformation("دریافت داده‌های نمودار داینامیک: ReactorId={ReactorId}, BatchId={BatchId}, FromDate={FromDate}, ToDate={ToDate}",
            filter.ReactorId, filter.BatchId, fromDate, toDate);

        var points = await _chartRepository.GetChartDataAsync(filter.ReactorId, filter.BatchId, fromDate, toDate, cancellationToken);

        foreach (var p in points)
        {
            p.LogDateShamsi = PersianDateHelper.ToShamsiDateString(p.LogDate);
        }

        _cache.Set(cacheKey, points, TimeSpan.FromSeconds(20));
        return points;
    }

    public async Task<DashboardSummaryResponseDto> GetDashboardSummaryAsync(ChartFilterRequestDto filter, CancellationToken cancellationToken = default)
    {
        var cacheKey = $"dash_summary_{filter.ReactorId}_{filter.BatchId}_{filter.FromDateShamsi}_{filter.ToDateShamsi}";
        if (_cache.TryGetValue(cacheKey, out DashboardSummaryResponseDto? cached) && cached != null)
        {
            return cached;
        }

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

        _logger.LogInformation("دریافت خلاصه داشبورد تحلیلی فرآیند: ReactorId={ReactorId}, BatchId={BatchId}, FromDate={FromDate}, ToDate={ToDate}",
            filter.ReactorId, filter.BatchId, fromDate, toDate);

        var summary = await _chartRepository.GetDashboardSummaryAsync(filter.ReactorId, filter.BatchId, fromDate, toDate, cancellationToken);

        foreach (var p in summary.TrendPoints)
        {
            p.LogDateShamsi = PersianDateHelper.ToShamsiDateString(p.LogDate);
        }

        foreach (var l in summary.RecentLogs)
        {
            l.LogDateShamsi = PersianDateHelper.ToShamsiDateString(l.LogDate);
        }

        _cache.Set(cacheKey, summary, TimeSpan.FromSeconds(15));
        return summary;
    }

    public async Task<int> InsertBatchLogAsync(InsertBatchLogRequestDto request, CancellationToken cancellationToken = default)
    {
        _logger.LogInformation("درخواست ثبت لاگ جدید در خط تولید برای بچ {BatchId}، راکتور {ReactorId}", request.BatchId, request.ReactorId);
        return await _chartRepository.InsertBatchLogAsync(request, cancellationToken);
    }
}
