-- =========================================================================
-- بهینه‌سازی فوق‌سریع گزارش‌های اکسل (بدون تغییر در ذره‌ای از محاسبات خروجی)
-- جایگزینی فراخوانی Scalar UDF dbo.FarsiDate روی ۵۷ هزار ردیف با جدول DimShamsiDate
-- =========================================================================
USE HalalSazan;
GO

-- ۱. ساخت جدول مرجع تاریخ شمسی (یک بار محاسبه از روی dbo.FarsiDate با دقت ۱۰۰٪)
IF OBJECT_ID('dbo.DimShamsiDate', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.DimShamsiDate (
        GregorianDate DATE NOT NULL PRIMARY KEY,
        ShDate VARCHAR(10) NOT NULL,
        ShYear SMALLINT NOT NULL,
        ShMonth TINYINT NOT NULL
    );

    ;WITH Nums AS (
        SELECT TOP (8000) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) - 1 AS n
        FROM sys.all_objects a
        CROSS JOIN sys.all_objects b
    ),
    Dates AS (
        SELECT DATEADD(day, n, CAST('2015-01-01' AS DATE)) AS GDate
        FROM Nums
    )
    INSERT INTO dbo.DimShamsiDate (GregorianDate, ShDate, ShYear, ShMonth)
    SELECT
        d.GDate,
        f.ShDate,
        CAST(LEFT(f.ShDate, 4) AS SMALLINT),
        CAST(SUBSTRING(f.ShDate, 6, 2) AS TINYINT)
    FROM Dates d
    CROSS APPLY (SELECT dbo.FarsiDate(CAST(d.GDate AS DATETIME)) AS ShDate) f
    WHERE f.ShDate IS NOT NULL AND LEN(f.ShDate) >= 10;

    CREATE INDEX IX_DimShamsiDate_YearMonth ON dbo.DimShamsiDate (ShYear, ShMonth) INCLUDE (ShDate);
END
GO

-- ۲. بهینه‌سازی sp_GetExcelFilterOptions
CREATE OR ALTER PROCEDURE dbo.sp_GetExcelFilterOptions
    @ReactorId INT = NULL,
    @Year INT = NULL,
    @Months NVARCHAR(MAX) = NULL,
    @BatchNumbers NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @ActualReactorId INT = @ReactorId;
    IF @ReactorId = 3 SET @ActualReactorId = 1;
    IF @ReactorId = 4 SET @ActualReactorId = 2;

    DECLARE @CoarseStart DATETIME = NULL;
    DECLARE @CoarseEnd DATETIME = NULL;
    IF @Year IS NOT NULL
    BEGIN
        SET @CoarseStart = DATEADD(day, -2, DATEADD(year, @Year - 1404, '2025-03-21'));
        SET @CoarseEnd = DATEADD(day, 2, DATEADD(year, @Year - 1404, '2026-03-20 23:59:59'));
    END;

    -- ۱. سال‌های موجود برای رآکتور انتخابی
    SELECT DISTINCT CAST(d.ShYear AS INT) AS [Year]
    FROM dbo.BatchProductionLog l WITH (NOLOCK)
    INNER JOIN dbo.Batch b WITH (NOLOCK) ON l.BatchId = b.BatchId
    INNER JOIN dbo.DimShamsiDate d WITH (NOLOCK) ON d.GregorianDate = CAST(l.EffectiveDate AS DATE)
    WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
    ORDER BY [Year];

    IF OBJECT_ID('tempdb..#ScopedOpt') IS NOT NULL DROP TABLE #ScopedOpt;

    SELECT DISTINCT
        d.ShDate,
        CAST(d.ShYear AS INT) AS ShYear,
        CAST(d.ShMonth AS INT) AS ShMonth,
        b.BatchId,
        b.BatchNum,
        b.ReactorId
    INTO #ScopedOpt
    FROM dbo.BatchProductionLog l WITH (NOLOCK)
    INNER JOIN dbo.Batch b WITH (NOLOCK) ON l.BatchId = b.BatchId
    INNER JOIN dbo.DimShamsiDate d WITH (NOLOCK) ON d.GregorianDate = CAST(l.EffectiveDate AS DATE)
    WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
      AND (@CoarseStart IS NULL OR l.EffectiveDate >= @CoarseStart)
      AND (@CoarseEnd IS NULL OR l.EffectiveDate <= @CoarseEnd)
      AND (@Year IS NULL OR d.ShYear = @Year);

    -- ۲. ماه‌های موجود برای رآکتور، سال و بچ‌های انتخابی
    SELECT DISTINCT ShMonth AS [Month]
    FROM #ScopedOpt
    WHERE (@BatchNumbers IS NULL OR BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
    ORDER BY [Month];

    -- ۳. تاریخ‌های شمسی موجود
    SELECT DISTINCT ShDate AS DateShamsi
    FROM #ScopedOpt
    WHERE (@Months IS NULL OR ShMonth IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
      AND (@BatchNumbers IS NULL OR BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
    ORDER BY DateShamsi;

    -- ۴. بچ‌های موجود
    SELECT DISTINCT
        BatchId,
        BatchNum AS BatchNumber,
        ReactorId
    FROM #ScopedOpt
    WHERE (@Months IS NULL OR ShMonth IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
    ORDER BY BatchNum ASC, ReactorId ASC;

    DROP TABLE #ScopedOpt;
END;
GO

-- ۳. بهینه‌سازی sp_GetExcelTahmasbiReport
CREATE OR ALTER PROCEDURE dbo.sp_GetExcelTahmasbiReport
    @ReactorId INT = NULL,
    @BatchId INT = NULL,
    @BatchIds NVARCHAR(MAX) = NULL,
    @BatchNumbers NVARCHAR(MAX) = NULL,
    @Year INT = NULL,
    @Month INT = NULL,
    @Months NVARCHAR(MAX) = NULL,
    @FromDate DATETIME = NULL,
    @ToDate DATETIME = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @ActualReactorId INT = @ReactorId;
    IF @ReactorId = 3 SET @ActualReactorId = 1;
    IF @ReactorId = 4 SET @ActualReactorId = 2;

    DECLARE @CoarseStart DATETIME = @FromDate;
    DECLARE @CoarseEnd DATETIME = @ToDate;
    IF @Year IS NOT NULL AND @CoarseStart IS NULL
        SET @CoarseStart = DATEADD(day, -2, DATEADD(year, @Year - 1404, '2025-03-21'));
    IF @Year IS NOT NULL AND @CoarseEnd IS NULL
        SET @CoarseEnd = DATEADD(day, 2, DATEADD(year, @Year - 1404, '2026-03-20 23:59:59'));

    ;WITH LogsTS AS (
        SELECT 
            l.Id,
            b.ReactorId,
            b.BatchId,
            b.BatchNum,
            l.EffectiveDate,
            d.ShYear,
            d.ShMonth,
            DATEADD(second, DATEDIFF(second, 0, ISNULL(l.InspectionTime, CAST(l.CreatedDate AS TIME))), CAST(CAST(l.EffectiveDate AS DATE) AS DATETIME)) AS LogTS,
            ISNULL(l.AlcoholLiter, 0) AS AlcoholLiter,
            ISNULL(l.AlcoholDegree, 0) AS AlcoholDegree,
            ISNULL(l.AcidKg, 0) AS AcidKg,
            ISNULL(l.ProductSpeed, 0) AS ProductSpeed,
            ISNULL(l.ProductDegree, 0) AS ProductDegree,
            ISNULL(l.AGSpeed, 0) AS AGSpeed,
            l.OutputType,
            s.StopDurationMinutes
        FROM dbo.BatchProductionLog l WITH (NOLOCK)
        INNER JOIN dbo.Batch b WITH (NOLOCK) ON l.BatchId = b.BatchId
        INNER JOIN dbo.DimShamsiDate d WITH (NOLOCK) ON d.GregorianDate = CAST(l.EffectiveDate AS DATE)
        LEFT JOIN (
            SELECT ToLogId, SUM(ISNULL(StopDurationMinutes, 0)) AS StopDurationMinutes
            FROM dbo.BatchProductionStop WITH (NOLOCK)
            WHERE ToLogId IS NOT NULL
            GROUP BY ToLogId
        ) s ON l.Id = s.ToLogId
        WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
          AND (@CoarseStart IS NULL OR l.EffectiveDate >= DATEADD(day, -35, @CoarseStart))
          AND (@CoarseEnd IS NULL OR l.EffectiveDate <= @CoarseEnd)
    ),
    WithLag AS (
        SELECT 
            *,
            CASE 
                WHEN LAG(LogTS) OVER (PARTITION BY ReactorId ORDER BY LogTS, Id) IS NULL THEN 60
                WHEN DATEDIFF(minute, LAG(LogTS) OVER (PARTITION BY ReactorId ORDER BY LogTS, Id), LogTS) < 0 THEN 0
                ELSE DATEDIFF(minute, LAG(LogTS) OVER (PARTITION BY ReactorId ORDER BY LogTS, Id), LogTS)
            END AS IntervalMinutes
        FROM LogsTS
    ),
    Filtered AS (
        SELECT *
        FROM WithLag
        WHERE (@BatchId IS NULL OR BatchId = @BatchId)
          AND (@CoarseStart IS NULL OR EffectiveDate >= @CoarseStart)
          AND (@CoarseEnd IS NULL OR EffectiveDate <= @CoarseEnd)
          AND (@FromDate IS NULL OR EffectiveDate >= @FromDate)
          AND (@ToDate IS NULL OR EffectiveDate <= @ToDate)
          AND (@Year IS NULL OR ShYear = @Year)
          AND (@Month IS NULL OR ShMonth = @Month)
          AND (@Months IS NULL OR ShMonth IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@BatchIds IS NULL OR BatchId IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchIds, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@BatchNumbers IS NULL OR BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
    )
    SELECT
        ISNULL(SUM(CASE WHEN OutputType = 1 THEN AlcoholLiter ELSE 0 END), 0) AS TotalAlcoholLiter,
        CAST(CASE WHEN SUM(CASE WHEN OutputType = 1 THEN AlcoholLiter ELSE 0 END) > 0 
                  THEN SUM(CASE WHEN OutputType = 1 THEN AlcoholLiter * AlcoholDegree ELSE 0 END) / 
                       SUM(CASE WHEN OutputType = 1 THEN AlcoholLiter ELSE 0 END)
                  ELSE 0 END AS DECIMAL(18,2)) AS AvgAlcoholDegree,
        ISNULL(SUM(CASE WHEN OutputType = 1 THEN AcidKg ELSE 0 END), 0) AS TotalAcidKg,
        ISNULL(SUM(CASE WHEN OutputType = 1 THEN ProductSpeed ELSE 0 END), 0) AS TotalProductAmount,
        CAST(CASE WHEN SUM(CASE WHEN OutputType = 1 THEN ProductSpeed ELSE 0 END) > 0 
                  THEN SUM(CASE WHEN OutputType = 1 THEN ProductSpeed * ProductDegree ELSE 0 END) / 
                       SUM(CASE WHEN OutputType = 1 THEN ProductSpeed ELSE 0 END)
                  ELSE 0 END AS DECIMAL(18,2)) AS AvgProductDegree,
        ISNULL(SUM(CASE WHEN OutputType = 1 THEN AGSpeed ELSE 0 END), 0) AS TotalWaterAmount,
        CAST(ISNULL(SUM(CASE WHEN StopDurationMinutes IS NULL AND AcidKg > 0 THEN IntervalMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS AcidInjectHours,
        CAST(ISNULL(SUM(CASE WHEN StopDurationMinutes IS NULL AND AlcoholLiter > 0 THEN IntervalMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS AlcoholInjectHours,
        CAST(ISNULL(SUM(CASE WHEN StopDurationMinutes IS NULL AND ProductSpeed > 0 AND OutputType = 1 THEN IntervalMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS ProductHours,
        CAST(ISNULL(SUM(CASE WHEN StopDurationMinutes IS NULL AND AGSpeed > 0 THEN IntervalMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS WaterDrainHours,
        CAST(ISNULL(SUM(CASE WHEN StopDurationMinutes IS NULL THEN IntervalMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS NetProductionHours,
        CAST(ISNULL(SUM(CASE WHEN StopDurationMinutes IS NOT NULL THEN StopDurationMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS StopHours,
        COUNT(DISTINCT BatchId) AS BatchCount
    FROM Filtered;
END;
GO

-- ۴. بهینه‌سازی sp_GetExcelMonthlyProductionReport
CREATE OR ALTER PROCEDURE dbo.sp_GetExcelMonthlyProductionReport
    @ReactorId INT = NULL,
    @BatchId INT = NULL,
    @BatchIds NVARCHAR(MAX) = NULL,
    @BatchNumbers NVARCHAR(MAX) = NULL,
    @Year INT = NULL,
    @Month INT = NULL,
    @Months NVARCHAR(MAX) = NULL,
    @FromDate DATETIME = NULL,
    @ToDate DATETIME = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @ActualReactorId INT = @ReactorId;
    IF @ReactorId = 3 SET @ActualReactorId = 1;
    IF @ReactorId = 4 SET @ActualReactorId = 2;

    DECLARE @CoarseStart DATETIME = @FromDate;
    DECLARE @CoarseEnd DATETIME = @ToDate;
    IF @Year IS NOT NULL AND @CoarseStart IS NULL
        SET @CoarseStart = DATEADD(day, -2, DATEADD(year, @Year - 1404, '2025-03-21'));
    IF @Year IS NOT NULL AND @CoarseEnd IS NULL
        SET @CoarseEnd = DATEADD(day, 2, DATEADD(year, @Year - 1404, '2026-03-20 23:59:59'));

    ;WITH DailyAgg AS (
        SELECT 
            d.ShDate AS DateStr,
            SUM(ISNULL(l.ProductSpeed, 0)) AS DailyAmount
        FROM dbo.BatchProductionLog l WITH (NOLOCK)
        INNER JOIN dbo.Batch b WITH (NOLOCK) ON l.BatchId = b.BatchId
        INNER JOIN dbo.DimShamsiDate d WITH (NOLOCK) ON d.GregorianDate = CAST(l.EffectiveDate AS DATE)
        WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
          AND (@BatchId IS NULL OR b.BatchId = @BatchId)
          AND (@BatchIds IS NULL OR b.BatchId IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchIds, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@BatchNumbers IS NULL OR b.BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@CoarseStart IS NULL OR l.EffectiveDate >= @CoarseStart)
          AND (@CoarseEnd IS NULL OR l.EffectiveDate <= @CoarseEnd)
          AND (@FromDate IS NULL OR l.EffectiveDate >= @FromDate)
          AND (@ToDate IS NULL OR l.EffectiveDate <= @ToDate)
          AND (@Year IS NULL OR d.ShYear = @Year)
          AND (@Month IS NULL OR d.ShMonth = @Month)
          AND (@Months IS NULL OR d.ShMonth IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND l.OutputType = 1
          AND l.ProductSpeed > 0
        GROUP BY d.ShDate
    ),
    WithCumulative AS (
        SELECT 
            DateStr,
            DailyAmount,
            SUM(DailyAmount) OVER (ORDER BY DateStr ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS CumulativeAmount,
            SUM(DailyAmount) OVER () AS TotalMonthAmount
        FROM DailyAgg
    )
    SELECT 
        DateStr,
        DailyAmount,
        CumulativeAmount,
        CAST(CASE WHEN TotalMonthAmount > 0 THEN (DailyAmount * 100.0) / TotalMonthAmount ELSE 0 END AS DECIMAL(18,2)) AS SharePercent
    FROM WithCumulative
    ORDER BY DateStr ASC;
END;
GO

-- ۵. بهینه‌سازی sp_GetExcelQualityStabilityReport
CREATE OR ALTER PROCEDURE dbo.sp_GetExcelQualityStabilityReport
    @ReactorId INT = NULL,
    @BatchId INT = NULL,
    @BatchIds NVARCHAR(MAX) = NULL,
    @BatchNumbers NVARCHAR(MAX) = NULL,
    @Year INT = NULL,
    @Month INT = NULL,
    @Months NVARCHAR(MAX) = NULL,
    @FromDate DATETIME = NULL,
    @ToDate DATETIME = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @ActualReactorId INT = @ReactorId;
    IF @ReactorId = 3 SET @ActualReactorId = 1;
    IF @ReactorId = 4 SET @ActualReactorId = 2;

    DECLARE @CoarseStart DATETIME = @FromDate;
    DECLARE @CoarseEnd DATETIME = @ToDate;
    IF @Year IS NOT NULL AND @CoarseStart IS NULL
        SET @CoarseStart = DATEADD(day, -2, DATEADD(year, @Year - 1404, '2025-03-21'));
    IF @Year IS NOT NULL AND @CoarseEnd IS NULL
        SET @CoarseEnd = DATEADD(day, 2, DATEADD(year, @Year - 1404, '2026-03-20 23:59:59'));

    ;WITH Brackets AS (
        SELECT 0 AS Code, N'کمتر از 75 درصد' AS RangeName
        UNION ALL SELECT 1, N'75 تا 80 درصد'
        UNION ALL SELECT 2, N'80 تا 85 درصد'
        UNION ALL SELECT 3, N'85 تا 90 درصد (کیفیت بالا)'
        UNION ALL SELECT 4, N'90 درصد و بالاتر (گرید استاندارد)'
    ),
    LogsTS AS (
        SELECT 
            l.Id,
            b.ReactorId,
            b.BatchId,
            b.BatchNum,
            l.EffectiveDate,
            d.ShYear,
            d.ShMonth,
            DATEADD(second, DATEDIFF(second, 0, ISNULL(l.InspectionTime, CAST(l.CreatedDate AS TIME))), CAST(CAST(l.EffectiveDate AS DATE) AS DATETIME)) AS LogTS,
            ISNULL(l.ProductSpeed, 0) AS ProductSpeed,
            ISNULL(l.ProductDegree, 0) AS ProductDegree,
            l.OutputType,
            s.StopDurationMinutes
        FROM dbo.BatchProductionLog l WITH (NOLOCK)
        INNER JOIN dbo.Batch b WITH (NOLOCK) ON l.BatchId = b.BatchId
        INNER JOIN dbo.DimShamsiDate d WITH (NOLOCK) ON d.GregorianDate = CAST(l.EffectiveDate AS DATE)
        LEFT JOIN (
            SELECT ToLogId, SUM(ISNULL(StopDurationMinutes, 0)) AS StopDurationMinutes
            FROM dbo.BatchProductionStop WITH (NOLOCK)
            WHERE ToLogId IS NOT NULL
            GROUP BY ToLogId
        ) s ON l.Id = s.ToLogId
        WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
          AND (@CoarseStart IS NULL OR l.EffectiveDate >= DATEADD(day, -35, @CoarseStart))
          AND (@CoarseEnd IS NULL OR l.EffectiveDate <= @CoarseEnd)
    ),
    WithLag AS (
        SELECT 
            *,
            CASE 
                WHEN LAG(LogTS) OVER (PARTITION BY ReactorId ORDER BY LogTS, Id) IS NULL THEN 60
                WHEN DATEDIFF(minute, LAG(LogTS) OVER (PARTITION BY ReactorId ORDER BY LogTS, Id), LogTS) < 0 THEN 0
                ELSE DATEDIFF(minute, LAG(LogTS) OVER (PARTITION BY ReactorId ORDER BY LogTS, Id), LogTS)
            END AS IntervalMinutes
        FROM LogsTS
    ),
    FilteredLogs AS (
        SELECT *
        FROM WithLag
        WHERE OutputType = 1
          AND ProductSpeed > 0
          AND (@BatchId IS NULL OR BatchId = @BatchId)
          AND (@CoarseStart IS NULL OR EffectiveDate >= @CoarseStart)
          AND (@CoarseEnd IS NULL OR EffectiveDate <= @CoarseEnd)
          AND (@FromDate IS NULL OR EffectiveDate >= @FromDate)
          AND (@ToDate IS NULL OR EffectiveDate <= @ToDate)
          AND (@Year IS NULL OR ShYear = @Year)
          AND (@BatchIds IS NULL OR BatchId IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchIds, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@BatchNumbers IS NULL OR BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@Month IS NULL OR ShMonth = @Month)
          AND (@Months IS NULL OR ShMonth IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
    ),
    LogsAgg AS (
        SELECT 
            CASE 
                WHEN ProductDegree < 75 THEN 0
                WHEN ProductDegree >= 75 AND ProductDegree < 80 THEN 1
                WHEN ProductDegree >= 80 AND ProductDegree < 85 THEN 2
                WHEN ProductDegree >= 85 AND ProductDegree < 90 THEN 3
                ELSE 4
            END AS BracketCode,
            SUM(ProductSpeed) AS VolumeLiter,
            SUM(CASE WHEN StopDurationMinutes IS NULL THEN IntervalMinutes ELSE 0 END) / 60.0 AS BracketHours
        FROM FilteredLogs
        GROUP BY 
            CASE 
                WHEN ProductDegree < 75 THEN 0
                WHEN ProductDegree >= 75 AND ProductDegree < 80 THEN 1
                WHEN ProductDegree >= 80 AND ProductDegree < 85 THEN 2
                WHEN ProductDegree >= 85 AND ProductDegree < 90 THEN 3
                ELSE 4
            END
    ),
    TotalSum AS (
        SELECT 
            ISNULL(SUM(VolumeLiter), 0) AS TotalVol,
            ISNULL(SUM(BracketHours), 0) AS TotalHrs
        FROM LogsAgg
    )
    SELECT 
        b.Code,
        b.RangeName,
        ISNULL(la.VolumeLiter, 0) AS VolumeLiter,
        CAST(CASE WHEN ts.TotalVol > 0 THEN (ISNULL(la.VolumeLiter, 0) * 100.0) / ts.TotalVol ELSE 0 END AS DECIMAL(18,2)) AS VolumePercent,
        CAST(ISNULL(la.BracketHours, 0) AS DECIMAL(18,2)) AS Hours,
        CAST(CASE WHEN ts.TotalHrs > 0 THEN (ISNULL(la.BracketHours, 0) * 100.0) / ts.TotalHrs ELSE 0 END AS DECIMAL(18,2)) AS HoursPercent,
        CAST(CASE WHEN ISNULL(la.BracketHours, 0) > 0 THEN la.VolumeLiter / la.BracketHours ELSE 0 END AS DECIMAL(18,1)) AS RatePerHour
    FROM Brackets b
    CROSS JOIN TotalSum ts
    LEFT JOIN LogsAgg la ON b.Code = la.BracketCode
    ORDER BY b.Code;
END;
GO

-- ۶. بهینه‌سازی sp_GetExcelBreakdownReport
CREATE OR ALTER PROCEDURE dbo.sp_GetExcelBreakdownReport
    @ReactorId INT = NULL,
    @BatchId INT = NULL,
    @BatchIds NVARCHAR(MAX) = NULL,
    @BatchNumbers NVARCHAR(MAX) = NULL,
    @Year INT = NULL,
    @Months NVARCHAR(MAX) = NULL,
    @FromDate DATETIME = NULL,
    @ToDate DATETIME = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @ActualReactorId INT = @ReactorId;
    IF @ReactorId = 3 SET @ActualReactorId = 1;
    IF @ReactorId = 4 SET @ActualReactorId = 2;

    IF @Year IS NULL SET @Year = 1405;
    DECLARE @CoarseStart DATETIME = DATEADD(day, -2, DATEADD(year, @Year - 1404, '2025-03-21'));
    DECLARE @CoarseEnd DATETIME = DATEADD(day, 2, DATEADD(year, @Year - 1404, '2026-03-20 23:59:59'));

    DECLARE @M TABLE (MonthNumber INT, MonthName NVARCHAR(50));
    INSERT INTO @M VALUES
        (1, N'فروردین'), (2, N'اردیبهشت'), (3, N'خرداد'), (4, N'تیر'),
        (5, N'مرداد'), (6, N'شهریور'), (7, N'مهر'), (8, N'آبان'),
        (9, N'آذر'), (10, N'دی'), (11, N'بهمن'), (12, N'اسفند');

    IF OBJECT_ID('tempdb..#BreakdownFiltered') IS NOT NULL DROP TABLE #BreakdownFiltered;

    ;WITH LogsTS AS (
        SELECT 
            l.Id,
            b.ReactorId,
            b.BatchId,
            b.BatchNum,
            l.EffectiveDate,
            d.ShYear,
            CAST(d.ShMonth AS INT) AS ShMonth,
            DATEADD(second, DATEDIFF(second, 0, ISNULL(l.InspectionTime, CAST(l.CreatedDate AS TIME))), CAST(CAST(l.EffectiveDate AS DATE) AS DATETIME)) AS LogTS,
            s.Id AS StopId,
            s.StopDurationMinutes,
            s.BatchStopTypeId,
            s.BatchStopOccurrenceTypeId
        FROM dbo.BatchProductionLog l WITH (NOLOCK)
        INNER JOIN dbo.Batch b WITH (NOLOCK) ON l.BatchId = b.BatchId
        INNER JOIN dbo.DimShamsiDate d WITH (NOLOCK) ON d.GregorianDate = CAST(l.EffectiveDate AS DATE)
        LEFT JOIN dbo.BatchProductionStop s WITH (NOLOCK) ON l.Id = s.ToLogId
        WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
          AND l.EffectiveDate >= DATEADD(day, -35, @CoarseStart)
          AND l.EffectiveDate <= @CoarseEnd
    ),
    WithLag AS (
        SELECT 
            *,
            CASE 
                WHEN LAG(LogTS) OVER (PARTITION BY ReactorId ORDER BY LogTS, Id) IS NULL THEN 60
                WHEN DATEDIFF(minute, LAG(LogTS) OVER (PARTITION BY ReactorId ORDER BY LogTS, Id), LogTS) < 0 THEN 0
                ELSE DATEDIFF(minute, LAG(LogTS) OVER (PARTITION BY ReactorId ORDER BY LogTS, Id), LogTS)
            END AS IntervalMinutes
        FROM LogsTS
    )
    SELECT *
    INTO #BreakdownFiltered
    FROM WithLag
    WHERE EffectiveDate >= @CoarseStart
      AND EffectiveDate <= @CoarseEnd
      AND (@FromDate IS NULL OR EffectiveDate >= @FromDate)
      AND (@ToDate IS NULL OR EffectiveDate <= @ToDate)
      AND ShYear = @Year
      AND (@BatchId IS NULL OR BatchId = @BatchId)
      AND (@BatchIds IS NULL OR BatchId IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchIds, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
      AND (@BatchNumbers IS NULL OR BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
      AND (@Months IS NULL OR ShMonth IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL));

    DECLARE @MaxExistingMonth INT;
    SELECT @MaxExistingMonth = ISNULL(MAX(CAST(d.ShMonth AS INT)), 12)
    FROM dbo.BatchProductionLog l WITH (NOLOCK)
    INNER JOIN dbo.DimShamsiDate d WITH (NOLOCK) ON d.GregorianDate = CAST(l.EffectiveDate AS DATE)
    WHERE l.EffectiveDate >= @CoarseStart AND l.EffectiveDate <= @CoarseEnd
      AND d.ShYear = @Year;

    SELECT 
        m.MonthNumber,
        m.MonthName,
        ISNULL(CAST(SUM(CASE WHEN f.StopDurationMinutes IS NULL THEN f.IntervalMinutes ELSE 0 END) / 60.0 AS DECIMAL(18,2)), 0) AS ProductionHours,
        ISNULL(CAST(SUM(CASE WHEN f.StopDurationMinutes IS NOT NULL THEN f.StopDurationMinutes ELSE 0 END) / 60.0 AS DECIMAL(18,2)), 0) AS StopHours
    FROM @M m
    LEFT JOIN #BreakdownFiltered f ON f.ShMonth = m.MonthNumber
    WHERE m.MonthNumber <= @MaxExistingMonth
      AND (@Months IS NULL OR m.MonthNumber IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
    GROUP BY m.MonthNumber, m.MonthName
    ORDER BY m.MonthNumber;

    DECLARE @TotalStopMinutes DECIMAL(18,2);
    SELECT @TotalStopMinutes = NULLIF(SUM(StopDurationMinutes), 0) FROM #BreakdownFiltered WHERE StopDurationMinutes IS NOT NULL;

    SELECT 
        ISNULL(ot.Title, N'سایر علل') AS Reason,
        CAST(SUM(f.StopDurationMinutes) / 60.0 AS DECIMAL(18,2)) AS Hours,
        CAST(SUM(f.StopDurationMinutes) * 100.0 / ISNULL(@TotalStopMinutes, 1) AS DECIMAL(18,2)) AS [Percent]
    FROM #BreakdownFiltered f
    LEFT JOIN dbo.BatchStopOccurrenceType ot WITH (NOLOCK) ON f.BatchStopOccurrenceTypeId = ot.Id
    WHERE f.StopDurationMinutes IS NOT NULL
    GROUP BY ISNULL(ot.Title, N'سایر علل')
    ORDER BY Hours DESC;

    SELECT 
        CASE 
            WHEN st.Title = N'پایان بچ' THEN N'بین تولید'
            ELSE ISNULL(st.Title, N'بین تولید')
        END AS OccurrenceName,
        CAST(SUM(f.StopDurationMinutes) / 60.0 AS DECIMAL(18,2)) AS Hours,
        CAST(SUM(f.StopDurationMinutes) * 100.0 / ISNULL(@TotalStopMinutes, 1) AS DECIMAL(18,2)) AS [Percent]
    FROM #BreakdownFiltered f
    LEFT JOIN dbo.BatchStopType st WITH (NOLOCK) ON f.BatchStopTypeId = st.Id
    WHERE f.StopDurationMinutes IS NOT NULL
    GROUP BY CASE WHEN st.Title = N'پایان بچ' THEN N'بین تولید' ELSE ISNULL(st.Title, N'بین تولید') END
    ORDER BY Hours DESC;

    SELECT
        CAST(ISNULL(SUM(CASE WHEN f.StopDurationMinutes IS NULL THEN f.IntervalMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS ProductionHours,
        CAST(ISNULL(SUM(CASE WHEN f.StopDurationMinutes IS NOT NULL THEN f.StopDurationMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS TotalStopHours,
        CAST(ISNULL(SUM(CASE WHEN f.BatchStopTypeId = 1 THEN f.StopDurationMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS InProcessStopHours,
        CAST(ISNULL(SUM(CASE WHEN f.BatchStopTypeId <> 1 AND f.StopDurationMinutes IS NOT NULL THEN f.StopDurationMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS StandbyStopHours
    FROM #BreakdownFiltered f;

    -- ۵. ماتریس ۲×۷ علل توقف (حین تولید / بین تولید × ۷ علت) به همراه تعداد وقوع و میانگین هر وقوع
    SELECT
        CASE WHEN f.BatchStopTypeId = 1 THEN 1 ELSE 2 END AS BatchStopTypeId,
        CASE WHEN f.BatchStopTypeId = 1 THEN N'حین تولید' ELSE N'بین تولید' END AS OccurrenceName,
        ISNULL(ot.Title, N'سایر علل') AS Reason,
        CAST(SUM(f.StopDurationMinutes) / 60.0 AS DECIMAL(18,2)) AS Hours,
        COUNT(DISTINCT f.StopId) AS IncidentCount,
        CAST(CASE WHEN COUNT(DISTINCT f.StopId) > 0 THEN (SUM(f.StopDurationMinutes) / 60.0) / COUNT(DISTINCT f.StopId) ELSE 0 END AS DECIMAL(18,2)) AS AvgHoursPerIncident
    FROM #BreakdownFiltered f
    LEFT JOIN dbo.BatchStopOccurrenceType ot WITH (NOLOCK) ON f.BatchStopOccurrenceTypeId = ot.Id
    WHERE f.StopDurationMinutes IS NOT NULL
    GROUP BY
        CASE WHEN f.BatchStopTypeId = 1 THEN 1 ELSE 2 END,
        CASE WHEN f.BatchStopTypeId = 1 THEN N'حین تولید' ELSE N'بین تولید' END,
        ISNULL(ot.Title, N'سایر علل')
    ORDER BY BatchStopTypeId, Hours DESC;

    DROP TABLE #BreakdownFiltered;
END;
GO

-- ۷. بهینه‌سازی sp_GetExcelReactorComparisonReport
CREATE OR ALTER PROCEDURE dbo.sp_GetExcelReactorComparisonReport
    @Year INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @Year IS NULL SET @Year = 1405;
    DECLARE @CoarseStart DATETIME = DATEADD(day, -2, DATEADD(year, @Year - 1404, '2025-03-21'));
    DECLARE @CoarseEnd DATETIME = DATEADD(day, 2, DATEADD(year, @Year - 1404, '2026-03-20 23:59:59'));

    DECLARE @M TABLE (MonthNumber INT, MonthName NVARCHAR(50));
    INSERT INTO @M VALUES
        (1, N'فروردین'), (2, N'اردیبهشت'), (3, N'خرداد'), (4, N'تیر'),
        (5, N'مرداد'), (6, N'شهریور'), (7, N'مهر'), (8, N'آبان'),
        (9, N'آذر'), (10, N'دی'), (11, N'بهمن'), (12, N'اسفند');

    ;WITH YearLogs AS (
        SELECT 
            CAST(d.ShMonth AS INT) AS ShMonth,
            b.ReactorId,
            ISNULL(l.ProductSpeed, 0) AS ProductSpeed
        FROM dbo.BatchProductionLog l WITH (NOLOCK)
        INNER JOIN dbo.Batch b WITH (NOLOCK) ON l.BatchId = b.BatchId
        INNER JOIN dbo.DimShamsiDate d WITH (NOLOCK) ON d.GregorianDate = CAST(l.EffectiveDate AS DATE)
        WHERE l.EffectiveDate >= @CoarseStart
          AND l.EffectiveDate <= @CoarseEnd
          AND d.ShYear = @Year
          AND l.OutputType = 1
          AND l.ProductSpeed > 0
    ),
    MaxMo AS (
        SELECT ISNULL(MAX(ShMonth), 12) AS MaxMonth FROM YearLogs
    )
    SELECT 
        m.MonthNumber,
        m.MonthName,
        ISNULL(SUM(CASE WHEN yl.ReactorId = 1 THEN yl.ProductSpeed ELSE 0 END), 0) AS Reactor3,
        ISNULL(SUM(CASE WHEN yl.ReactorId = 2 THEN yl.ProductSpeed ELSE 0 END), 0) AS Reactor4,
        ISNULL(SUM(CASE WHEN yl.ReactorId NOT IN (1, 2) THEN yl.ProductSpeed ELSE 0 END), 0) AS Reactor36,
        ISNULL(SUM(yl.ProductSpeed), 0) AS Total
    FROM @M m
    CROSS JOIN MaxMo mm
    LEFT JOIN YearLogs yl ON yl.ShMonth = m.MonthNumber
    WHERE m.MonthNumber <= mm.MaxMonth
    GROUP BY m.MonthNumber, m.MonthName
    ORDER BY m.MonthNumber;
END;
GO

-- ۸. بهینه‌سازی sp_GetExcelMassBalanceReport
CREATE OR ALTER PROCEDURE dbo.sp_GetExcelMassBalanceReport
    @ReactorId INT = NULL,
    @BatchId INT = NULL,
    @BatchIds NVARCHAR(MAX) = NULL,
    @BatchNumbers NVARCHAR(MAX) = NULL,
    @Year INT = NULL,
    @Month INT = NULL,
    @Months NVARCHAR(MAX) = NULL,
    @FromDate DATETIME = NULL,
    @ToDate DATETIME = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @ActualReactorId INT = @ReactorId;
    IF @ReactorId = 3 SET @ActualReactorId = 1;
    IF @ReactorId = 4 SET @ActualReactorId = 2;

    DECLARE @CoarseStart DATETIME = @FromDate;
    DECLARE @CoarseEnd DATETIME = @ToDate;
    IF @Year IS NOT NULL AND @CoarseStart IS NULL
        SET @CoarseStart = DATEADD(day, -2, DATEADD(year, @Year - 1404, '2025-03-21'));
    IF @Year IS NOT NULL AND @CoarseEnd IS NULL
        SET @CoarseEnd = DATEADD(day, 2, DATEADD(year, @Year - 1404, '2026-03-20 23:59:59'));

    ;WITH FilteredLogs AS (
        SELECT 
            ISNULL(l.AlcoholLiter, 0) AS AlcoholLiter,
            ISNULL(l.AlcoholDegree, 0) AS AlcoholDegree,
            ISNULL(l.AcidKg, 0) AS AcidKg,
            ISNULL(l.ProductSpeed, 0) AS ProductSpeed,
            ISNULL(l.ProductDegree, 0) AS ProductDegree,
            ISNULL(l.AGSpeed, 0) AS AGSpeed,
            ISNULL(l.Ethanol_Liter, 0) AS Ethanol_Liter,
            ISNULL(l.Acid_Liter, 0) AS Acid_Liter,
            ISNULL(l.EthylAcetate_Liter, 0) AS EthylAcetate_Liter,
            ISNULL(l.Water_Liter, 0) AS Water_Liter
        FROM dbo.BatchProductionLog l WITH (NOLOCK)
        INNER JOIN dbo.Batch b WITH (NOLOCK) ON l.BatchId = b.BatchId
        INNER JOIN dbo.DimShamsiDate d WITH (NOLOCK) ON d.GregorianDate = CAST(l.EffectiveDate AS DATE)
        WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
          AND (@BatchId IS NULL OR b.BatchId = @BatchId)
          AND (@BatchIds IS NULL OR b.BatchId IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchIds, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@BatchNumbers IS NULL OR b.BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@CoarseStart IS NULL OR l.EffectiveDate >= @CoarseStart)
          AND (@CoarseEnd IS NULL OR l.EffectiveDate <= @CoarseEnd)
          AND (@FromDate IS NULL OR l.EffectiveDate >= @FromDate)
          AND (@ToDate IS NULL OR l.EffectiveDate <= @ToDate)
          AND (@Year IS NULL OR d.ShYear = @Year)
          AND (@Month IS NULL OR d.ShMonth = @Month)
          AND (@Months IS NULL OR d.ShMonth IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
    ),
    Agg AS (
        SELECT
            ISNULL(SUM(AlcoholLiter), 0) AS SumAlc,
            ISNULL(SUM(CASE WHEN ProductSpeed > 0 THEN ProductSpeed * (100.0 - ProductDegree) / 100.0 ELSE 0 END), 0) AS SumAlcOut,
            ISNULL(SUM(Ethanol_Liter), 0) AS SumEthanol,
            ISNULL(SUM(AcidKg), 0) AS SumAcid,
            ISNULL(SUM(Acid_Liter), 0) AS SumAcidOut,
            ISNULL(SUM(ProductSpeed), 0) AS SumProd,
            ISNULL(SUM(EthylAcetate_Liter), 0) AS SumEA,
            ISNULL(SUM(AGSpeed), 0) AS SumAG,
            ISNULL(SUM(Water_Liter), 0) AS SumWater
        FROM FilteredLogs
    )
    SELECT N'الکل اتیلیک (Ethanol)' AS Component, SumAlc AS InputLiter, SumAlcOut AS OutputLiter, SumEthanol AS RemainingLiter, CAST(SumAlc * 0.789 AS DECIMAL(18,2)) AS TheoreticalKg, CAST(SumAlc - (SumAlcOut + SumEthanol) AS DECIMAL(18,2)) AS DeviationLiter FROM Agg
    UNION ALL
    SELECT N'اسید استیک (Acetic Acid)', SumAcid, SumAcidOut, CAST(SumAcid * 0.05 AS DECIMAL(18,2)), CAST(SumAcid * 1.05 AS DECIMAL(18,2)), CAST(SumAcid - (SumAcidOut + (SumAcid * 0.05)) AS DECIMAL(18,2)) FROM Agg
    UNION ALL
    SELECT N'اتیل استات نهایی (Ethyl Acetate)', 0, SumProd, SumEA, CAST(SumProd * 0.902 AS DECIMAL(18,2)), CAST(SumProd - SumEA AS DECIMAL(18,2)) FROM Agg
    UNION ALL
    SELECT N'آب واکنش و فرآیندی (Water)', 0, SumAG, SumWater, CAST(SumAG * 1.0 AS DECIMAL(18,2)), CAST(SumAG - SumWater AS DECIMAL(18,2)) FROM Agg;
END;
GO

-- ۹. بهینه‌سازی sp_GetExcelRawLogs
CREATE OR ALTER PROCEDURE dbo.sp_GetExcelRawLogs
    @ReactorId INT = NULL,
    @BatchId INT = NULL,
    @BatchIds NVARCHAR(MAX) = NULL,
    @BatchNumbers NVARCHAR(MAX) = NULL,
    @Year INT = NULL,
    @Month INT = NULL,
    @Months NVARCHAR(MAX) = NULL,
    @FromDate DATETIME = NULL,
    @ToDate DATETIME = NULL,
    @Search NVARCHAR(100) = NULL,
    @PageIndex INT = 1,
    @PageSize INT = 20
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @ActualReactorId INT = @ReactorId;
    IF @ReactorId = 3 SET @ActualReactorId = 1;
    IF @ReactorId = 4 SET @ActualReactorId = 2;

    DECLARE @CoarseStart DATETIME = @FromDate;
    DECLARE @CoarseEnd DATETIME = @ToDate;
    IF @Year IS NOT NULL AND @CoarseStart IS NULL
        SET @CoarseStart = DATEADD(day, -2, DATEADD(year, @Year - 1404, '2025-03-21'));
    IF @Year IS NOT NULL AND @CoarseEnd IS NULL
        SET @CoarseEnd = DATEADD(day, 2, DATEADD(year, @Year - 1404, '2026-03-20 23:59:59'));

    DECLARE @Offset INT = (@PageIndex - 1) * @PageSize;

    IF OBJECT_ID('tempdb..#RawFiltered') IS NOT NULL DROP TABLE #RawFiltered;

    SELECT
        l.Id,
        b.BatchId,
        b.BatchNum,
        CASE WHEN b.ReactorId = 1 THEN 3 WHEN b.ReactorId = 2 THEN 4 ELSE 36 END AS ReactorNum,
        d.ShDate,
        l.EffectiveDate,
        l.InspectionTime,
        l.AlcoholLiter,
        l.AlcoholDegree,
        l.AcidKg,
        l.AcidUnit,
        l.AcidNumber,
        l.InputAzeotropeType,
        l.InputAzeotropeAmount,
        l.ReactorPressure,
        l.ReactorLevel,
        l.DistillationTopTemp,
        l.DistillationTopPressure,
        l.OilInputTemp,
        l.OilInputPressure,
        l.CondenserWaterTemp,
        l.CondenserWaterPressure,
        l.CondenserOutWaterTemp,
        l.CondenserFluidTemp,
        l.RefluxAmount,
        l.RefluxFluidTemp,
        l.ProductSpeed,
        l.ProductAmount,
        l.ProductDegree,
        l.OutputType,
        l.AGSpeed,
        l.AGAmount,
        l.Description,
        l.CreatedDate
    INTO #RawFiltered
    FROM dbo.BatchProductionLog l WITH (NOLOCK)
    INNER JOIN dbo.Batch b WITH (NOLOCK) ON l.BatchId = b.BatchId
    INNER JOIN dbo.DimShamsiDate d WITH (NOLOCK) ON d.GregorianDate = CAST(l.EffectiveDate AS DATE)
    WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
      AND (@BatchId IS NULL OR l.BatchId = @BatchId)
      AND (@BatchIds IS NULL OR b.BatchId IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchIds, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
      AND (@BatchNumbers IS NULL OR b.BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
      AND (@CoarseStart IS NULL OR l.EffectiveDate >= @CoarseStart)
      AND (@CoarseEnd IS NULL OR l.EffectiveDate <= @CoarseEnd)
      AND (@FromDate IS NULL OR l.EffectiveDate >= @FromDate)
      AND (@ToDate IS NULL OR l.EffectiveDate <= @ToDate)
      AND (@Year IS NULL OR d.ShYear = @Year)
      AND (@Month IS NULL OR d.ShMonth = @Month)
      AND (@Months IS NULL OR d.ShMonth IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
      AND (@Search IS NULL OR @Search = '' 
           OR l.Description LIKE '%' + @Search + '%' 
           OR CAST(b.BatchNum AS NVARCHAR(20)) LIKE '%' + @Search + '%');

    SELECT COUNT(Id) AS TotalCount FROM #RawFiltered;

    SELECT 
        Id, BatchId, BatchNum, ReactorNum,
        ISNULL(ShDate, CONVERT(VARCHAR(10), EffectiveDate, 111)) AS OperatorManualDateFA,
        ISNULL(ShDate, CONVERT(VARCHAR(10), EffectiveDate, 111)) AS DateStr,
        CONVERT(VARCHAR(5), InspectionTime, 108) AS InspectionTime,
        ISNULL(AlcoholLiter, 0) AS AlcoholLiter,
        ISNULL(AlcoholLiter, 0) AS AlcoholIn,
        ISNULL(AlcoholDegree, 0) AS AlcoholDegree,
        ISNULL(AlcoholDegree, 0) AS AlcoholDeg,
        ISNULL(AcidKg, 0) AS AcidKg,
        ISNULL(AcidKg, 0) AS AcidIn,
        ISNULL(AcidUnit, N'کیلوگرم') AS AcidUnit,
        ISNULL(AcidNumber, 0) AS AcidNumber,
        ISNULL(AcidNumber, 0) AS AcidNum,
        ISNULL(InputAzeotropeType, 0) AS InputAzeotropeType,
        ISNULL(InputAzeotropeAmount, 0) AS InputAzeotropeAmount,
        ISNULL(ReactorPressure, 0) AS ReactorPressure,
        ISNULL(ReactorPressure, 0) AS ReactorPress,
        ISNULL(ReactorLevel, 0) AS ReactorLevel,
        ISNULL(DistillationTopTemp, 0) AS DistillationTopTemp,
        ISNULL(DistillationTopTemp, 0) AS DistilTopTemp,
        ISNULL(DistillationTopPressure, 0) AS DistillationTopPressure,
        ISNULL(OilInputTemp, 0) AS OilInputTemp,
        ISNULL(OilInputPressure, 0) AS OilInputPressure,
        ISNULL(CondenserWaterTemp, 0) AS CondenserWaterTemp,
        ISNULL(CondenserWaterPressure, 0) AS CondenserWaterPressure,
        ISNULL(CondenserOutWaterTemp, 0) AS CondenserOutWaterTemp,
        ISNULL(CondenserFluidTemp, 0) AS CondenserFluidTemp,
        ISNULL(RefluxAmount, 0) AS RefluxAmount,
        ISNULL(RefluxFluidTemp, 0) AS RefluxFluidTemp,
        ISNULL(ProductSpeed, 0) AS ProductSpeed,
        ISNULL(ProductAmount, 0) AS ProductAmount,
        ISNULL(ProductDegree, 0) AS ProductDegree,
        ISNULL(ProductDegree, 0) AS ProductDeg,
        ISNULL(OutputType, 1) AS OutputType,
        CASE ISNULL(OutputType, 1)
            WHEN 1 THEN N'ایزوتروپ'
            WHEN 2 THEN N'الکل 600'
            WHEN 3 THEN N'الکل 700'
            WHEN 4 THEN N'پساب 1300'
            WHEN 5 THEN N'آب خروجی 400'
            ELSE N'نامشخص'
        END AS OutputTypeTitle,
        ISNULL(AGSpeed, 0) AS AGSpeed,
        ISNULL(AGAmount, 0) AS AGAmount,
        ISNULL(AGAmount, 0) AS WaterOut,
        ISNULL(Description, N'') AS [Description],
        ISNULL(Description, N'') AS [Desc],
        N'اپراتور سیستم' AS OperatorName,
        CONVERT(VARCHAR(10), CreatedDate, 120) AS CreatedDateStr,
        CONVERT(VARCHAR(8), CreatedDate, 108) AS CreatedTimeStr
    FROM #RawFiltered
    ORDER BY Id DESC
    OFFSET @Offset ROWS
    FETCH NEXT @PageSize ROWS ONLY;

    DROP TABLE #RawFiltered;
END;
GO
