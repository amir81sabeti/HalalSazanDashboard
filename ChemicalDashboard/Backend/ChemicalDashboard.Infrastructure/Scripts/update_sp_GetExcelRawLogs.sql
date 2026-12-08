-- =========================================================================
-- به‌روزرسانی sp_GetExcelRawLogs با پشتیبانی کامل از تمام فیلترهای اسلایسر
-- =========================================================================
USE HalalSazan;
GO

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
        dbo.FarsiDate(l.EffectiveDate) AS ShDate,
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
    FROM dbo.BatchProductionLog l
    INNER JOIN dbo.Batch b ON l.BatchId = b.BatchId
    WHERE (@ActualReactorId IS NULL OR b.ReactorId = @ActualReactorId)
      AND (@BatchId IS NULL OR l.BatchId = @BatchId)
      AND (@BatchIds IS NULL OR b.BatchId IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchIds, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
      AND (@BatchNumbers IS NULL OR b.BatchNum IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@BatchNumbers, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
      AND (@CoarseStart IS NULL OR l.EffectiveDate >= @CoarseStart)
      AND (@CoarseEnd IS NULL OR l.EffectiveDate <= @CoarseEnd)
      AND (@FromDate IS NULL OR l.EffectiveDate >= @FromDate)
      AND (@ToDate IS NULL OR l.EffectiveDate <= @ToDate)
      AND (@Year IS NULL OR CAST(LEFT(dbo.FarsiDate(l.EffectiveDate), 4) AS INT) = @Year)
      AND (@Month IS NULL OR CAST(SUBSTRING(dbo.FarsiDate(l.EffectiveDate), 6, 2) AS INT) = @Month)
      AND (@Months IS NULL OR CAST(SUBSTRING(dbo.FarsiDate(l.EffectiveDate), 6, 2) AS INT) IN (SELECT TRY_CAST(TRIM(value) AS INT) FROM STRING_SPLIT(@Months, ',') WHERE TRY_CAST(TRIM(value) AS INT) IS NOT NULL))
      AND (@Search IS NULL OR @Search = '' 
           OR l.Description LIKE '%' + @Search + '%' 
           OR CAST(b.BatchNum AS NVARCHAR(20)) LIKE '%' + @Search + '%');

    SELECT COUNT(Id) AS TotalCount FROM #RawFiltered;

    SELECT 
        Id,
        BatchId,
        BatchNum,
        ReactorNum,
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
