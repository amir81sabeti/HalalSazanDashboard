-- =========================================================================
-- MASTER SQL PROCEDURE DEFINITIONS FOR EXCEL & SOFTWARE PERFECT PARITY
-- Updated: Dynamic Persian Year/Month detection, Chronological LogTS LAG,
-- Exact OutputType=1 parity, BatchNum matching, and Cascading Filter Options
-- =========================================================================
USE HalalSazan;
GO

-- 1. sp_GetExcelTahmasbiReport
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

    IF OBJECT_ID('tempdb..#TahmasbiFiltered') IS NOT NULL DROP TABLE #TahmasbiFiltered;

    ;WITH LogsTS AS (
        SELECT 
            l.Id,
            b.ReactorId,
            b.BatchId,
            b.BatchNum,
            l.BatchNumber,
            l.CreatedDate,
            l.EffectiveDate,
            DATEADD(second, DATEDIFF(second, 0, ISNULL(l.InspectionTime, CAST(l.CreatedDate AS TIME))), CAST(CAST(l.EffectiveDate AS DATE) AS DATETIME)) AS LogTS,
            ISNULL(l.AlcoholLiter, 0) AS AlcoholLiter,
            ISNULL(l.AlcoholDegree, 0) AS AlcoholDegree,
            ISNULL(l.AcidKg, 0) AS AcidKg,
            ISNULL(l.ProductSpeed, 0) AS ProductSpeed,
            ISNULL(l.ProductDegree, 0) AS ProductDegree,
            ISNULL(l.AGSpeed, 0) AS AGSpeed,
            l.OutputType,
            s.StopDurationMinutes
        FROM dbo.BatchProductionLog l
        INNER JOIN dbo.Batch b ON l.BatchId = b.BatchId
        LEFT JOIN (
            SELECT ToLogId, SUM(ISNULL(StopDurationMinutes, 0)) AS StopDurationMinutes
            FROM dbo.BatchProductionStop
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
    PreFiltered AS (
        SELECT *, dbo.FarsiDate(EffectiveDate) AS ShDate
        FROM WithLag
        WHERE (@BatchId IS NULL OR BatchId = @BatchId)
          AND (@CoarseStart IS NULL OR EffectiveDate >= @CoarseStart)
          AND (@CoarseEnd IS NULL OR EffectiveDate <= @CoarseEnd)
          AND (@FromDate IS NULL OR EffectiveDate >= @FromDate)
          AND (@ToDate IS NULL OR EffectiveDate <= @ToDate)
          AND (@BatchIds IS NULL OR BatchId IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchIds, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@BatchNumbers IS NULL OR BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
    )
    SELECT *
    INTO #TahmasbiFiltered
    FROM PreFiltered
    WHERE (@Year IS NULL OR CAST(LEFT(ShDate, 4) AS INT) = @Year)
      AND (@Month IS NULL OR CAST(SUBSTRING(ShDate, 6, 2) AS INT) = @Month)
      AND (@Months IS NULL OR CAST(SUBSTRING(ShDate, 6, 2) AS INT) IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL));

    SELECT
        -- مقادیر ورودی و خروجی برای نوع محصول آیزوتروپ (OutputType = 1) مطابق پیوت‌تیبل اکسل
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

        -- محاسبات ساعات فرآیندی (کل ردیف‌ها برای اسید/الکل/آب/خالص/توقف، و OutputType=1 برای محصول‌گیری)
        CAST(ISNULL(SUM(CASE WHEN StopDurationMinutes IS NULL AND AcidKg > 0 THEN IntervalMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS AcidInjectHours,
        CAST(ISNULL(SUM(CASE WHEN StopDurationMinutes IS NULL AND AlcoholLiter > 0 THEN IntervalMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS AlcoholInjectHours,
        CAST(ISNULL(SUM(CASE WHEN StopDurationMinutes IS NULL AND ProductSpeed > 0 AND OutputType = 1 THEN IntervalMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS ProductHours,
        CAST(ISNULL(SUM(CASE WHEN StopDurationMinutes IS NULL AND AGSpeed > 0 THEN IntervalMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS WaterDrainHours,

        CAST(ISNULL(SUM(CASE WHEN StopDurationMinutes IS NULL THEN IntervalMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS NetProductionHours,
        CAST(ISNULL(SUM(CASE WHEN StopDurationMinutes IS NOT NULL THEN StopDurationMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS StopHours
    FROM #TahmasbiFiltered;

    DROP TABLE #TahmasbiFiltered;
END;
GO

-- 2. sp_GetExcelMonthlyProductionReport (Chart 2 اکسل: تولید در ماه)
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

    ;WITH BaseLogs AS (
        SELECT 
            l.EffectiveDate,
            dbo.FarsiDate(l.EffectiveDate) AS ShDate,
            ISNULL(l.ProductSpeed, 0) AS ProductSpeed
        FROM dbo.BatchProductionLog l
        INNER JOIN dbo.Batch b ON l.BatchId = b.BatchId
        WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
          AND (@BatchId IS NULL OR b.BatchId = @BatchId)
          AND (@BatchIds IS NULL OR b.BatchId IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchIds, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@BatchNumbers IS NULL OR b.BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@CoarseStart IS NULL OR l.EffectiveDate >= @CoarseStart)
          AND (@CoarseEnd IS NULL OR l.EffectiveDate <= @CoarseEnd)
          AND (@FromDate IS NULL OR l.EffectiveDate >= @FromDate)
          AND (@ToDate IS NULL OR l.EffectiveDate <= @ToDate)
          AND l.OutputType = 1
          AND l.ProductSpeed > 0
    ),
    DailyAgg AS (
        SELECT 
            ShDate AS DateStr,
            SUM(ProductSpeed) AS DailyAmount
        FROM BaseLogs
        WHERE (@Year IS NULL OR CAST(LEFT(ShDate, 4) AS INT) = @Year)
          AND (@Month IS NULL OR CAST(SUBSTRING(ShDate, 6, 2) AS INT) = @Month)
          AND (@Months IS NULL OR CAST(SUBSTRING(ShDate, 6, 2) AS INT) IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
        GROUP BY ShDate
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

-- 3. sp_GetExcelQualityStabilityReport (Charts 3 & 4 اکسل: پایداری کیفی)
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
            DATEADD(second, DATEDIFF(second, 0, ISNULL(l.InspectionTime, CAST(l.CreatedDate AS TIME))), CAST(CAST(l.EffectiveDate AS DATE) AS DATETIME)) AS LogTS,
            ISNULL(l.ProductSpeed, 0) AS ProductSpeed,
            ISNULL(l.ProductDegree, 0) AS ProductDegree,
            l.OutputType,
            s.StopDurationMinutes
        FROM dbo.BatchProductionLog l
        INNER JOIN dbo.Batch b ON l.BatchId = b.BatchId
        LEFT JOIN (
            SELECT ToLogId, SUM(ISNULL(StopDurationMinutes, 0)) AS StopDurationMinutes
            FROM dbo.BatchProductionStop
            WHERE ToLogId IS NOT NULL
            GROUP BY ToLogId
        ) s ON l.Id = s.ToLogId
        WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
    ),
    WithLag AS (
        SELECT 
            *,
            dbo.FarsiDate(EffectiveDate) AS ShDate,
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
          AND (@Year IS NULL OR CAST(LEFT(ShDate, 4) AS INT) = @Year)
          AND (@BatchIds IS NULL OR BatchId IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchIds, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@BatchNumbers IS NULL OR BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@Month IS NULL OR CAST(SUBSTRING(ShDate, 6, 2) AS INT) = @Month)
          AND (@Months IS NULL OR CAST(SUBSTRING(ShDate, 6, 2) AS INT) IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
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

-- 4. sp_GetExcelBreakdownReport (Charts 6, 7, 8, 9 اکسل)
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
            DATEADD(second, DATEDIFF(second, 0, ISNULL(l.InspectionTime, CAST(l.CreatedDate AS TIME))), CAST(CAST(l.EffectiveDate AS DATE) AS DATETIME)) AS LogTS,
            s.Id AS StopId,
            s.StopDurationMinutes,
            s.BatchStopTypeId,
            s.BatchStopOccurrenceTypeId
        FROM dbo.BatchProductionLog l
        INNER JOIN dbo.Batch b ON l.BatchId = b.BatchId
        LEFT JOIN dbo.BatchProductionStop s ON l.Id = s.ToLogId
        WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
    ),
    WithLag AS (
        SELECT 
            *,
            dbo.FarsiDate(EffectiveDate) AS ShDate,
            CASE 
                WHEN LAG(LogTS) OVER (PARTITION BY ReactorId ORDER BY LogTS, Id) IS NULL THEN 60
                WHEN DATEDIFF(minute, LAG(LogTS) OVER (PARTITION BY ReactorId ORDER BY LogTS, Id), LogTS) < 0 THEN 0
                ELSE DATEDIFF(minute, LAG(LogTS) OVER (PARTITION BY ReactorId ORDER BY LogTS, Id), LogTS)
            END AS IntervalMinutes
        FROM LogsTS
    )
    SELECT 
        *,
        CAST(SUBSTRING(ShDate, 6, 2) AS INT) AS ShMonth
    INTO #BreakdownFiltered
    FROM WithLag
    WHERE EffectiveDate >= @CoarseStart
      AND EffectiveDate <= @CoarseEnd
      AND (@FromDate IS NULL OR EffectiveDate >= @FromDate)
      AND (@ToDate IS NULL OR EffectiveDate <= @ToDate)
      AND CAST(LEFT(ShDate, 4) AS INT) = @Year
      AND (@BatchId IS NULL OR BatchId = @BatchId)
      AND (@BatchIds IS NULL OR BatchId IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchIds, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
      AND (@BatchNumbers IS NULL OR BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
      AND (@Months IS NULL OR CAST(SUBSTRING(ShDate, 6, 2) AS INT) IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL));

    DECLARE @MaxExistingMonth INT;
    SELECT @MaxExistingMonth = ISNULL(MAX(CAST(SUBSTRING(dbo.FarsiDate(EffectiveDate), 6, 2) AS INT)), 12)
    FROM dbo.BatchProductionLog
    WHERE EffectiveDate >= @CoarseStart AND EffectiveDate <= @CoarseEnd
      AND CAST(LEFT(dbo.FarsiDate(EffectiveDate), 4) AS INT) = @Year;

    -- 1. توقفات و تولید به تفکیک ماه‌های موجود در سال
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

    -- 2. دلایل توقفات (Chart 9 اکسل)
    DECLARE @TotalStopMinutes DECIMAL(18,2);
    SELECT @TotalStopMinutes = NULLIF(SUM(StopDurationMinutes), 0) FROM #BreakdownFiltered WHERE StopDurationMinutes IS NOT NULL;

    SELECT 
        ISNULL(ot.Title, N'سایر علل') AS Reason,
        CAST(SUM(f.StopDurationMinutes) / 60.0 AS DECIMAL(18,2)) AS Hours,
        CAST(SUM(f.StopDurationMinutes) * 100.0 / ISNULL(@TotalStopMinutes, 1) AS DECIMAL(18,2)) AS [Percent]
    FROM #BreakdownFiltered f
    LEFT JOIN dbo.BatchStopOccurrenceType ot ON f.BatchStopOccurrenceTypeId = ot.Id
    WHERE f.StopDurationMinutes IS NOT NULL
    GROUP BY ISNULL(ot.Title, N'سایر علل')
    ORDER BY Hours DESC;

    -- 3. دوره وقوع توقف (حین تولید vs بین تولید)
    SELECT 
        CASE 
            WHEN st.Title = N'پایان بچ' THEN N'بین تولید'
            ELSE ISNULL(st.Title, N'بین تولید')
        END AS OccurrenceName,
        CAST(SUM(f.StopDurationMinutes) / 60.0 AS DECIMAL(18,2)) AS Hours,
        CAST(SUM(f.StopDurationMinutes) * 100.0 / ISNULL(@TotalStopMinutes, 1) AS DECIMAL(18,2)) AS [Percent]
    FROM #BreakdownFiltered f
    LEFT JOIN dbo.BatchStopType st ON f.BatchStopTypeId = st.Id
    WHERE f.StopDurationMinutes IS NOT NULL
    GROUP BY CASE WHEN st.Title = N'پایان بچ' THEN N'بین تولید' ELSE ISNULL(st.Title, N'بین تولید') END
    ORDER BY Hours DESC;

    -- 4. شاخص‌های کلی تفکیکی
    SELECT
        CAST(ISNULL(SUM(CASE WHEN f.StopDurationMinutes IS NULL THEN f.IntervalMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS ProductionHours,
        CAST(ISNULL(SUM(CASE WHEN f.StopDurationMinutes IS NOT NULL THEN f.StopDurationMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS TotalStopHours,
        CAST(ISNULL(SUM(CASE WHEN f.BatchStopTypeId = 1 THEN f.StopDurationMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS InProcessStopHours,
        CAST(ISNULL(SUM(CASE WHEN f.BatchStopTypeId <> 1 AND f.StopDurationMinutes IS NOT NULL THEN f.StopDurationMinutes ELSE 0 END) / 60.0, 0) AS DECIMAL(18,2)) AS StandbyStopHours
    FROM #BreakdownFiltered f;

    DROP TABLE #BreakdownFiltered;
END;
GO

-- 5. sp_GetExcelReactorComparisonReport (Chart 1 اکسل: شیت tolid)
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
            CAST(SUBSTRING(dbo.FarsiDate(l.EffectiveDate), 6, 2) AS INT) AS ShMonth,
            b.ReactorId,
            ISNULL(l.ProductSpeed, 0) AS ProductSpeed
        FROM dbo.BatchProductionLog l
        INNER JOIN dbo.Batch b ON l.BatchId = b.BatchId
        WHERE l.EffectiveDate >= @CoarseStart
          AND l.EffectiveDate <= @CoarseEnd
          AND CAST(LEFT(dbo.FarsiDate(l.EffectiveDate), 4) AS INT) = @Year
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

-- 6. sp_GetExcelMassBalanceReport (موازنه جرم واقعی)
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
        FROM dbo.BatchProductionLog l
        INNER JOIN dbo.Batch b ON l.BatchId = b.BatchId
        WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
          AND (@BatchId IS NULL OR b.BatchId = @BatchId)
          AND (@BatchIds IS NULL OR b.BatchId IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchIds, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@BatchNumbers IS NULL OR b.BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
          AND (@CoarseStart IS NULL OR l.EffectiveDate >= @CoarseStart)
          AND (@CoarseEnd IS NULL OR l.EffectiveDate <= @CoarseEnd)
          AND (@FromDate IS NULL OR l.EffectiveDate >= @FromDate)
          AND (@ToDate IS NULL OR l.EffectiveDate <= @ToDate)
          AND (@Year IS NULL OR CAST(LEFT(dbo.FarsiDate(l.EffectiveDate), 4) AS INT) = @Year)
          AND (@Month IS NULL OR CAST(SUBSTRING(dbo.FarsiDate(l.EffectiveDate), 6, 2) AS INT) = @Month)
          AND (@Months IS NULL OR CAST(SUBSTRING(dbo.FarsiDate(l.EffectiveDate), 6, 2) AS INT) IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
    )
    SELECT
        N'الکل اتیلیک (Ethanol)' AS Component,
        ISNULL(SUM(AlcoholLiter), 0) AS InputLiter,
        ISNULL(SUM(CASE WHEN ProductSpeed > 0 THEN ProductSpeed * (100.0 - ProductDegree) / 100.0 ELSE 0 END), 0) AS OutputLiter,
        ISNULL(SUM(Ethanol_Liter), 0) AS RemainingLiter,
        CAST(ISNULL(SUM(AlcoholLiter) * 0.789, 0) AS DECIMAL(18,2)) AS TheoreticalKg,
        CAST(ISNULL(SUM(AlcoholLiter) - (SUM(CASE WHEN ProductSpeed > 0 THEN ProductSpeed * (100.0 - ProductDegree) / 100.0 ELSE 0 END) + SUM(Ethanol_Liter)), 0) AS DECIMAL(18,2)) AS DeviationLiter
    FROM FilteredLogs
    UNION ALL
    SELECT
        N'اسید استیک (Acetic Acid)',
        ISNULL(SUM(AcidKg), 0),
        ISNULL(SUM(Acid_Liter), 0),
        CAST(ISNULL(SUM(AcidKg) * 0.05, 0) AS DECIMAL(18,2)),
        CAST(ISNULL(SUM(AcidKg) * 1.05, 0) AS DECIMAL(18,2)),
        CAST(ISNULL(SUM(AcidKg) - (SUM(Acid_Liter) + (SUM(AcidKg) * 0.05)), 0) AS DECIMAL(18,2))
    FROM FilteredLogs
    UNION ALL
    SELECT
        N'اتیل استات نهایی (Ethyl Acetate)',
        0,
        ISNULL(SUM(ProductSpeed), 0),
        ISNULL(SUM(EthylAcetate_Liter), 0),
        CAST(ISNULL(SUM(ProductSpeed) * 0.902, 0) AS DECIMAL(18,2)),
        CAST(ISNULL(SUM(ProductSpeed) - SUM(EthylAcetate_Liter), 0) AS DECIMAL(18,2))
    FROM FilteredLogs
    UNION ALL
    SELECT
        N'آب واکنش و فرآیندی (Water)',
        0,
        ISNULL(SUM(AGSpeed), 0),
        ISNULL(SUM(Water_Liter), 0),
        CAST(ISNULL(SUM(AGSpeed) * 1.0, 0) AS DECIMAL(18,2)),
        CAST(ISNULL(SUM(AGSpeed) - SUM(Water_Liter), 0) AS DECIMAL(18,2))
    FROM FilteredLogs;
END;
GO

-- 7. sp_GetExcelFilterOptions (اسلایسرهای آبشاری دقیقاً مشابه اکسل)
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

    -- 1. سال‌های موجود برای رآکتور انتخابی
    SELECT DISTINCT CAST(LEFT(dbo.FarsiDate(l.EffectiveDate), 4) AS INT) AS [Year]
    FROM dbo.BatchProductionLog l
    INNER JOIN dbo.Batch b ON l.BatchId = b.BatchId
    WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
    ORDER BY [Year];

    -- 2. ماه‌های موجود برای رآکتور، سال و بچ‌های انتخابی
    SELECT DISTINCT CAST(SUBSTRING(dbo.FarsiDate(l.EffectiveDate), 6, 2) AS INT) AS [Month]
    FROM dbo.BatchProductionLog l
    INNER JOIN dbo.Batch b ON l.BatchId = b.BatchId
    WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
      AND (@CoarseStart IS NULL OR l.EffectiveDate >= @CoarseStart)
      AND (@CoarseEnd IS NULL OR l.EffectiveDate <= @CoarseEnd)
      AND (@Year IS NULL OR CAST(LEFT(dbo.FarsiDate(l.EffectiveDate), 4) AS INT) = @Year)
      AND (@BatchNumbers IS NULL OR b.BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
    ORDER BY [Month];

    -- 3. تاریخ‌های شمسی موجود برای رآکتور، سال، ماه‌ها و بچ‌های انتخابی
    SELECT DISTINCT dbo.FarsiDate(l.EffectiveDate) AS DateShamsi
    FROM dbo.BatchProductionLog l
    INNER JOIN dbo.Batch b ON l.BatchId = b.BatchId
    WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
      AND (@CoarseStart IS NULL OR l.EffectiveDate >= @CoarseStart)
      AND (@CoarseEnd IS NULL OR l.EffectiveDate <= @CoarseEnd)
      AND (@Year IS NULL OR CAST(LEFT(dbo.FarsiDate(l.EffectiveDate), 4) AS INT) = @Year)
      AND (@Months IS NULL OR CAST(SUBSTRING(dbo.FarsiDate(l.EffectiveDate), 6, 2) AS INT) IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
      AND (@BatchNumbers IS NULL OR b.BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
    ORDER BY DateShamsi;

    -- 4. بچ‌های موجود برای رآکتور، سال و ماه‌های انتخابی
    SELECT DISTINCT
        b.BatchId,
        b.BatchNum AS BatchNumber,
        b.ReactorId
    FROM dbo.BatchProductionLog l
    INNER JOIN dbo.Batch b ON l.BatchId = b.BatchId
    WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
      AND (@CoarseStart IS NULL OR l.EffectiveDate >= @CoarseStart)
      AND (@CoarseEnd IS NULL OR l.EffectiveDate <= @CoarseEnd)
      AND (@Year IS NULL OR CAST(LEFT(dbo.FarsiDate(l.EffectiveDate), 4) AS INT) = @Year)
      AND (@Months IS NULL OR CAST(SUBSTRING(dbo.FarsiDate(l.EffectiveDate), 6, 2) AS INT) IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
    ORDER BY b.BatchNum ASC, b.ReactorId ASC;
END;
GO
