import { useQuery, useQueries } from '@tanstack/react-query';
import axios from 'axios';
import {
  TahmasbiSummaryData,
  MonthlyProductionItem,
  QualityStabilityBracket,
  BreakdownMonthItem,
  StopReasonItem,
  StopOccurrenceItem,
  StopMatrixItem,
  ReactorComparisonMonthItem,
  MassBalanceItem,
  RawLogSampleItem,
} from '@/services/data/excelReportData';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestampUtc: string;
}

export interface ExcelFilterParams {
  reactorId?: number;
  batchId?: number;
  batchIds?: string;
  batchNumbers?: string;
  year?: number;
  month?: number;
  months?: string;
  fromDateShamsi?: string;
  toDateShamsi?: string;
}

export interface BreakdownReportResponse {
  productionHours: number;
  totalStopHours: number;
  inProcessStopHours: number;
  standbyStopHours: number;
  monthlyBreakdown: BreakdownMonthItem[];
  stopReasons: StopReasonItem[];
  occurrenceTypes: { occurrenceName: string; hours: number; percent: number }[];
  stopMatrix?: StopMatrixItem[];
}

export interface RawLogsPagedResponse {
  totalCount: number;
  pageIndex: number;
  pageSize: number;
  items: RawLogSampleItem[];
}

/**
 * واکشی مستقیم یک بسته کامل داده (طهماسبی + توقفات ۲×۷ + پایداری کیفی) برای یک رآکتور مشخص
 * جهت ساخت گزارش تحلیلی مدیریت (Word) با تطابق ۱۰۰٪ با صفحه گزارش اکسل
 */
export const fetchExcelReactorReportBundle = async (
  reactorNumber: 3 | 4,
  filter: Omit<ExcelFilterParams, 'reactorId'>
): Promise<{
  reactorNumber: 3 | 4;
  tahmasbi: TahmasbiSummaryData;
  breakdown: BreakdownReportResponse;
  stability: QualityStabilityBracket[];
}> => {
  const params = {
    reactorId: reactorNumber,
    batchId: filter.batchId,
    batchIds: filter.batchIds,
    batchNumbers: filter.batchNumbers,
    year: filter.year,
    month: filter.month,
    months: filter.months,
    fromDateShamsi: filter.fromDateShamsi,
    toDateShamsi: filter.toDateShamsi,
  };

  const [tahRes, brkRes, qualRes] = await Promise.all([
    axios.get<ApiResponse<any>>('/api/excelreport/tahmasbi-report', { params }),
    axios.get<ApiResponse<any>>('/api/excelreport/breakdown', { params }),
    axios.get<ApiResponse<any[]>>('/api/excelreport/quality-stability', { params }),
  ]);

  const td = tahRes.data.data || {};
  const tahmasbi: TahmasbiSummaryData = {
    inputAlcoholLiter: Number(td.totalAlcoholLiter || td.TotalAlcoholLiter || 0),
    avgAlcoholDegree: Number(td.avgAlcoholDegree || td.AvgAlcoholDegree || 0),
    inputAcidLiter: Number(td.totalAcidKg || td.TotalAcidKg || 0),
    outputAzeotropeLiter: Number(td.totalProductAmount || td.TotalProductAmount || 0),
    avgAzeotropeDegree: Number(td.avgProductDegree || td.AvgProductDegree || 0),
    outputWaterLiter: Number(td.totalWaterAmount || td.TotalWaterAmount || 0),
    acidInjectHours: Number(td.acidInjectHours || td.AcidInjectHours || 0),
    alcoholInjectHours: Number(td.alcoholInjectHours || td.AlcoholInjectHours || 0),
    productHours: Number(td.productHours || td.ProductHours || 0),
    waterDrainHours: Number(td.waterDrainHours || td.WaterDrainHours || 0),
    netProductionHours: Number(td.netProductionHours || td.NetProductionHours || 0),
    stopHours: Number(td.stopHours || td.StopHours || 0),
    totalProductionHours: Number(td.totalProductionHours || td.TotalProductionHours || 0),
    batchCount: Number(td.batchCount || td.BatchCount || 0),
    productEfficiency: Number(td.productEfficiency || td.ProductEfficiency || 0),
    waterEfficiency: Number(td.waterEfficiency || td.WaterEfficiency || 0),
    productionEfficiency: Number(td.productionEfficiency || td.ProductionEfficiency || 0),
    flowRates: (td.flowRates || td.FlowRates || []).map((f: any) => ({
      name: f.name || f.Name,
      inOperationRate: Number(f.inOperationRate || f.InOperationRate || 0),
      overallRate: Number(f.overallRate || f.OverallRate || 0),
      unit: f.unit || f.Unit || 'L/h',
    })),
  };

  const bd = brkRes.data.data || {};
  const breakdown: BreakdownReportResponse = {
    productionHours: Number(bd.productionHours || bd.ProductionHours || 0),
    totalStopHours: Number(bd.totalStopHours || bd.TotalStopHours || 0),
    inProcessStopHours: Number(bd.inProcessStopHours || bd.InProcessStopHours || 0),
    standbyStopHours: Number(bd.standbyStopHours || bd.StandbyStopHours || 0),
    monthlyBreakdown: (bd.monthlyBreakdown || bd.MonthlyBreakdown || []).map((m: any) => ({
      monthNumber: m.monthNumber || m.MonthNumber,
      monthName: m.monthName || m.MonthName,
      year: filter.year ?? 1404,
      productionHours: Number(m.productionHours || m.ProductionHours || 0),
      stopHours: Number(m.stopHours || m.StopHours || 0),
      availabilityPercent: Number(m.availabilityPercent || m.AvailabilityPercent || 0),
    })),
    stopReasons: (bd.stopReasons || bd.StopReasons || []).map((r: any) => ({
      reason: r.reason || r.Reason,
      hours: Number(r.hours || r.Hours || 0),
      percent: Number(r.percent || r.Percent || 0),
    })),
    occurrenceTypes: (bd.occurrenceTypes || bd.OccurrenceTypes || []).map((o: any) => ({
      occurrenceName: o.occurrenceName || o.OccurrenceName,
      hours: Number(o.hours || o.Hours || 0),
      percent: Number(o.percent || o.Percent || 0),
    })),
    stopMatrix: (bd.stopMatrix || bd.StopMatrix || []).map((m: any) => ({
      batchStopTypeId: Number(m.batchStopTypeId || m.BatchStopTypeId || 2),
      occurrenceName: m.occurrenceName || m.OccurrenceName || 'بین تولید',
      reason: m.reason || m.Reason || 'سایر علل',
      hours: Number(m.hours || m.Hours || 0),
      incidentCount: Number(m.incidentCount || m.IncidentCount || 0),
      avgHoursPerIncident: Number(m.avgHoursPerIncident || m.AvgHoursPerIncident || 0),
    })),
  };

  const stability: QualityStabilityBracket[] = (qualRes.data.data || []).map((q: any) => ({
    code: Number(q.code ?? q.Code ?? 0),
    rangeName: q.rangeName || q.RangeName || '',
    volumeLiter: Number(q.volumeLiter ?? q.VolumeLiter ?? 0),
    volumePercent: Number(q.volumePercent ?? q.VolumePercent ?? 0),
    hours: Number(q.hours ?? q.Hours ?? 0),
    hoursPercent: Number(q.hoursPercent ?? q.HoursPercent ?? 0),
    ratePerHour: Number(q.ratePerHour ?? q.RatePerHour ?? 0),
  }));

  return { reactorNumber, tahmasbi, breakdown, stability };
};

/**
 * دریافت گزارش خلاصه وضعیت تولید و راندمان‌ها (Tahmasbi Report) از سرور
 */
export const useExcelTahmasbiReport = (filter: ExcelFilterParams, enabled: boolean = true) => {
  return useQuery<TahmasbiSummaryData>({
    enabled,
    queryKey: [
      'excel-tahmasbi',
      filter.reactorId ?? 'all',
      filter.batchId ?? 'all',
      filter.batchIds ?? '',
      filter.batchNumbers ?? '',
      filter.year ?? 'all',
      filter.month ?? 'all',
      filter.months ?? 'all',
      filter.fromDateShamsi ?? '',
      filter.toDateShamsi ?? '',
    ],
    queryFn: async () => {
      const response = await axios.get<ApiResponse<any>>('/api/excelreport/tahmasbi-report', {
        params: {
          reactorId: filter.reactorId,
          batchId: filter.batchId,
          batchIds: filter.batchIds,
          batchNumbers: filter.batchNumbers,
          year: filter.year,
          month: filter.month,
          months: filter.months,
          fromDateShamsi: filter.fromDateShamsi,
          toDateShamsi: filter.toDateShamsi,
        },
      });
      const d = response.data.data;
      return {
        inputAlcoholLiter: Number(d.totalAlcoholLiter || d.TotalAlcoholLiter || d.inputAlcoholLiter || 0),
        avgAlcoholDegree: Number(d.avgAlcoholDegree || d.AvgAlcoholDegree || 0),
        inputAcidLiter: Number(d.totalAcidKg || d.TotalAcidKg || d.inputAcidLiter || 0),
        outputAzeotropeLiter: Number(d.totalProductAmount || d.TotalProductAmount || d.outputAzeotropeLiter || 0),
        avgAzeotropeDegree: Number(d.avgProductDegree || d.AvgProductDegree || d.avgAzeotropeDegree || 0),
        outputWaterLiter: Number(d.totalWaterAmount || d.TotalWaterAmount || d.outputWaterLiter || 0),
        acidInjectHours: Number(d.acidInjectHours || d.AcidInjectHours || 0),
        alcoholInjectHours: Number(d.alcoholInjectHours || d.AlcoholInjectHours || 0),
        productHours: Number(d.productHours || d.ProductHours || 0),
        waterDrainHours: Number(d.waterDrainHours || d.WaterDrainHours || 0),
        netProductionHours: Number(d.netProductionHours || d.NetProductionHours || 0),
        stopHours: Number(d.stopHours || d.StopHours || 0),
        totalProductionHours: Number(d.totalProductionHours || d.TotalProductionHours || 0),
        batchCount: Number(d.batchCount || d.BatchCount || 0),
        productEfficiency: Number(d.productEfficiency || d.ProductEfficiency || 0),
        waterEfficiency: Number(d.waterEfficiency || d.WaterEfficiency || 0),
        productionEfficiency: Number(d.productionEfficiency || d.ProductionEfficiency || 0),
        acidInjectHoursFormatted: d.acidInjectHoursFormatted || d.AcidInjectHoursFormatted,
        alcoholInjectHoursFormatted: d.alcoholInjectHoursFormatted || d.AlcoholInjectHoursFormatted,
        productHoursFormatted: d.productHoursFormatted || d.ProductHoursFormatted,
        waterDrainHoursFormatted: d.waterDrainHoursFormatted || d.WaterDrainHoursFormatted,
        netProductionHoursFormatted: d.netProductionHoursFormatted || d.NetProductionHoursFormatted,
        stopHoursFormatted: d.stopHoursFormatted || d.StopHoursFormatted,
        totalProductionHoursFormatted: d.totalProductionHoursFormatted || d.TotalProductionHoursFormatted,
        flowRates: (d.flowRates || d.FlowRates || []).map((f: any) => ({
          name: f.name || f.Name,
          inOperationRate: Number(f.inOperationRate || f.InOperationRate || 0),
          overallRate: Number(f.overallRate || f.OverallRate || 0),
          unit: f.unit || f.Unit || 'L/h',
        })),
      };
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
};

/**
 * دریافت روند تولید در ماه به تفکیک روز و تولید تجمعی از سرور
 */
export const useExcelMonthlyProduction = (filter: ExcelFilterParams, year?: number, enabled: boolean = true) => {
  return useQuery<MonthlyProductionItem[]>({
    enabled,
    queryKey: [
      'excel-monthly-production',
      filter.reactorId ?? 'all',
      filter.batchId ?? 'all',
      filter.batchIds ?? '',
      filter.batchNumbers ?? '',
      year ?? filter.year ?? 1405,
      filter.month ?? 'all',
      filter.months ?? 'all',
      filter.fromDateShamsi ?? '',
      filter.toDateShamsi ?? '',
    ],
    queryFn: async () => {
      const response = await axios.get<ApiResponse<any[]>>('/api/excelreport/monthly-production', {
        params: {
          reactorId: filter.reactorId,
          batchId: filter.batchId,
          batchIds: filter.batchIds,
          batchNumbers: filter.batchNumbers,
          year: year ?? filter.year ?? 1405,
          month: filter.month,
          months: filter.months,
          fromDateShamsi: filter.fromDateShamsi,
          toDateShamsi: filter.toDateShamsi,
        },
      });
      return response.data.data.map((item) => ({
        date: item.dateStr || item.DateStr,
        amount: Number(item.dailyAmount || item.DailyAmount || 0),
        sharePercent: Number(item.sharePercent || item.SharePercent || 0),
        cumulative: Number(item.cumulativeAmount || item.CumulativeAmount || 0),
      }));
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
};

/**
 * دریافت گزارش پایداری کیفی سیستم در ۵ بازه استاندارد از سرور
 */
export const useExcelQualityStability = (filter: ExcelFilterParams, enabled: boolean = true) => {
  return useQuery<QualityStabilityBracket[]>({
    enabled,
    queryKey: [
      'excel-quality-stability',
      filter.reactorId ?? 'all',
      filter.batchId ?? 'all',
      filter.batchIds ?? '',
      filter.batchNumbers ?? '',
      filter.year ?? 'all',
      filter.month ?? 'all',
      filter.months ?? 'all',
      filter.fromDateShamsi ?? '',
      filter.toDateShamsi ?? '',
    ],
    queryFn: async () => {
      const response = await axios.get<ApiResponse<any[]>>('/api/excelreport/quality-stability', {
        params: {
          reactorId: filter.reactorId,
          batchId: filter.batchId,
          batchIds: filter.batchIds,
          batchNumbers: filter.batchNumbers,
          year: filter.year,
          month: filter.month,
          months: filter.months,
          fromDateShamsi: filter.fromDateShamsi,
          toDateShamsi: filter.toDateShamsi,
        },
      });
      return response.data.data.map((item) => ({
        code: item.code || item.Code,
        rangeName: item.rangeName || item.RangeName,
        volumeLiter: Number(item.volumeLiter || item.VolumeLiter || 0),
        volumePercent: Number(item.volumePercent || item.VolumePercent || 0),
        hours: Number(item.hours || item.Hours || 0),
        hoursPercent: Number(item.hoursPercent || item.HoursPercent || 0),
        ratePerHour: Number(item.ratePerHour || item.RatePerHour || 0),
      }));
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
};

/**
 * دریافت گزارش جامع توقفات و راندمان از سرور
 */
export const useExcelBreakdownReport = (filter: ExcelFilterParams, enabled: boolean = true) => {
  return useQuery<BreakdownReportResponse>({
    enabled,
    queryKey: [
      'excel-breakdown',
      filter.reactorId ?? 'all',
      filter.batchId ?? 'all',
      filter.batchIds ?? '',
      filter.batchNumbers ?? '',
      filter.year ?? 'all',
      filter.months ?? 'all',
      filter.fromDateShamsi ?? '',
      filter.toDateShamsi ?? '',
    ],
    queryFn: async () => {
      const response = await axios.get<ApiResponse<any>>('/api/excelreport/breakdown', {
        params: {
          reactorId: filter.reactorId,
          batchId: filter.batchId,
          batchIds: filter.batchIds,
          batchNumbers: filter.batchNumbers,
          year: filter.year,
          months: filter.months,
          fromDateShamsi: filter.fromDateShamsi,
          toDateShamsi: filter.toDateShamsi,
        },
      });
      const d = response.data.data;
      return {
        productionHours: Number(d.productionHours || d.ProductionHours || 0),
        totalStopHours: Number(d.totalStopHours || d.TotalStopHours || 0),
        inProcessStopHours: Number(d.inProcessStopHours || d.InProcessStopHours || 0),
        standbyStopHours: Number(d.standbyStopHours || d.StandbyStopHours || 0),
        monthlyBreakdown: (d.monthlyBreakdown || d.MonthlyBreakdown || []).map((m: any) => ({
          monthNumber: m.monthNumber || m.MonthNumber,
          monthName: m.monthName || m.MonthName,
          year: filter.year ?? 1404,
          productionHours: Number(m.productionHours || m.ProductionHours || 0),
          stopHours: Number(m.stopHours || m.StopHours || 0),
          availabilityPercent: Number(m.availabilityPercent || m.AvailabilityPercent || 0),
        })),
        stopReasons: (d.stopReasons || d.StopReasons || []).map((r: any) => ({
          reason: r.reason || r.Reason,
          hours: Number(r.hours || r.Hours || 0),
          percent: Number(r.percent || r.Percent || 0),
        })),
        occurrenceTypes: (d.occurrenceTypes || d.OccurrenceTypes || []).map((o: any) => ({
          occurrenceName: o.occurrenceName || o.OccurrenceName,
          hours: Number(o.hours || o.Hours || 0),
          percent: Number(o.percent || o.Percent || 0),
        })),
        stopMatrix: (d.stopMatrix || d.StopMatrix || []).map((m: any) => ({
          batchStopTypeId: Number(m.batchStopTypeId || m.BatchStopTypeId || 2),
          occurrenceName: m.occurrenceName || m.OccurrenceName || 'بین تولید',
          reason: m.reason || m.Reason || 'سایر علل',
          hours: Number(m.hours || m.Hours || 0),
          incidentCount: Number(m.incidentCount || m.IncidentCount || 0),
          avgHoursPerIncident: Number(m.avgHoursPerIncident || m.AvgHoursPerIncident || 0),
        })),
      };
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
};

/**
 * دریافت گزارش مقایسه تولید ماهانه رآکتورها از سرور
 */
export const useExcelReactorComparison = (year?: number, enabled: boolean = true) => {
  return useQuery<ReactorComparisonMonthItem[]>({
    enabled,
    queryKey: ['excel-reactor-comparison', year ?? 1405],
    queryFn: async () => {
      const response = await axios.get<ApiResponse<any[]>>('/api/excelreport/reactor-comparison', {
        params: { year: year ?? 1405 },
      });
      return response.data.data.map((item) => ({
        monthNumber: item.monthNumber || item.MonthNumber,
        monthName: item.monthName || item.MonthName,
        year: 1405,
        reactor3: Number(item.reactor3 || item.Reactor3 || 0),
        reactor4: Number(item.reactor4 || item.Reactor4 || 0),
        reactor36: Number(item.reactor36 || item.Reactor36 || 0),
        total: Number(item.total || item.Total || 0),
      }));
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
};

/**
 * دریافت موازنه جرمی و بازده شیمیایی از سرور
 */
export const useExcelMassBalance = (filter: ExcelFilterParams, enabled: boolean = true) => {
  return useQuery<MassBalanceItem[]>({
    enabled,
    queryKey: [
      'excel-mass-balance',
      filter.reactorId ?? 'all',
      filter.batchId ?? 'all',
      filter.batchIds ?? '',
      filter.batchNumbers ?? '',
      filter.year ?? 'all',
      filter.month ?? 'all',
      filter.months ?? 'all',
      filter.fromDateShamsi ?? '',
      filter.toDateShamsi ?? '',
    ],
    queryFn: async () => {
      const response = await axios.get<ApiResponse<any[]>>('/api/excelreport/mass-balance', {
        params: {
          reactorId: filter.reactorId,
          batchId: filter.batchId,
          batchIds: filter.batchIds,
          batchNumbers: filter.batchNumbers,
          year: filter.year,
          month: filter.month,
          months: filter.months,
          fromDateShamsi: filter.fromDateShamsi,
          toDateShamsi: filter.toDateShamsi,
        },
      });
      return response.data.data.map((item) => ({
        component: item.component || item.Component,
        inputLiter: Number(item.inputLiter || item.InputLiter || 0),
        outputLiter: Number(item.outputLiter || item.OutputLiter || 0),
        remainingLiter: Number(item.remainingLiter || item.RemainingLiter || 0),
        theoreticalKg: Number(item.theoreticalKg || item.TheoreticalKg || 0),
        deviationLiter: Number(item.deviationLiter || item.DeviationLiter || 0),
      }));
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
};

/**
 * دریافت لاگ‌های خام پایگاه داده با جستجو و پیجینیشن از سرور
 */
export const useExcelRawLogs = (
  filter: ExcelFilterParams,
  search?: string,
  pageIndex: number = 1,
  pageSize: number = 20,
  enabled: boolean = true
) => {
  return useQuery<RawLogsPagedResponse>({
    enabled,
    queryKey: [
      'excel-raw-logs',
      filter.reactorId ?? 'all',
      filter.batchId ?? 'all',
      filter.batchIds ?? '',
      filter.batchNumbers ?? '',
      filter.year ?? 'all',
      filter.month ?? 'all',
      filter.months ?? 'all',
      filter.fromDateShamsi ?? '',
      filter.toDateShamsi ?? '',
      search ?? '',
      pageIndex,
      pageSize,
    ],
    queryFn: async () => {
      const response = await axios.get<ApiResponse<any>>('/api/excelreport/raw-logs', {
        params: {
          reactorId: filter.reactorId,
          batchId: filter.batchId,
          batchIds: filter.batchIds,
          batchNumbers: filter.batchNumbers,
          year: filter.year,
          month: filter.month,
          months: filter.months,
          fromDateShamsi: filter.fromDateShamsi,
          toDateShamsi: filter.toDateShamsi,
          search: search || undefined,
          pageIndex,
          pageSize,
        },
      });
      const d = response.data.data;
      return {
        totalCount: d.totalCount || d.TotalCount || 0,
        pageIndex: d.pageIndex || d.PageIndex || 1,
        pageSize: d.pageSize || d.PageSize || 20,
        items: (d.items || d.Items || []).map((l: any) => ({
          id: l.id || l.Id,
          date: l.dateStr || l.DateStr,
          reactorNum: l.reactorNum || l.ReactorNum,
          batchNum: l.batchNum || l.BatchNum,
          inspectionTime: l.inspectionTime || l.InspectionTime,
          alcoholIn: Number(l.alcoholIn || l.AlcoholIn || 0),
          alcoholDeg: Number(l.alcoholDeg || l.AlcoholDeg || 0),
          acidIn: Number(l.acidIn || l.AcidIn || 0),
          acidNum: Number(l.acidNum || l.AcidNum || 0),
          productAmount: Number(l.productAmount || l.ProductAmount || 0),
          productDeg: Number(l.productDeg || l.ProductDeg || 0),
          waterOut: Number(l.waterOut || l.WaterOut || 0),
          reactorPress: Number(l.reactorPress || l.ReactorPress || 0),
          distilTopTemp: Number(l.distilTopTemp || l.DistilTopTemp || 0),
          refluxAmount: Number(l.refluxAmount || l.RefluxAmount || 0),
          desc: l.desc || l.Desc || '',
        })),
      };
    },
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
};

export interface ExcelFilterOptionsResponse {
  availableYears: number[];
  availableMonths: number[];
  availableDates: string[];
  availableBatches: { batchId: number; batchNumber: number; reactorId: number }[];
}

/**
 * دریافت گزینه‌های آبشاری اسلایسرها (سال‌ها، ماه‌های موجود، تاریخ‌ها و بچ‌ها)
 */
export const useExcelFilterOptions = (
  reactorId?: number,
  year?: number,
  months?: string,
  batchNumbers?: string
) => {
  return useQuery<ExcelFilterOptionsResponse>({
    queryKey: ['excel-filter-options', reactorId ?? 'all', year ?? 'all', months ?? '', batchNumbers ?? ''],
    queryFn: async () => {
      const response = await axios.get<ApiResponse<ExcelFilterOptionsResponse>>('/api/excelreport/filter-options', {
        params: { reactorId, year, months: months || undefined, batchNumbers: batchNumbers || undefined },
      });
      const d = response.data.data;
      return {
        availableYears: d.availableYears ?? [],
        availableMonths: d.availableMonths ?? [],
        availableDates: d.availableDates ?? [],
        availableBatches: d.availableBatches ?? [],
      };
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
};


export type ExcelTabKey =
  | 'tahmasbi'
  | 'monthly'
  | 'stability'
  | 'breakdown'
  | 'reactors'
  | 'massBalance'
  | 'rawDatabase';

export interface CompareBatchDescriptor {
  batchId: number;
  batchNumber: number;
  reactorId: number;
  logCount?: number;
}

/**
 * واکشی موازی داده‌های هر بچ به صورت مجزا برای حالت «مقایسه چند بچ» در تمامی شیت‌های گزارش اکسل
 * بدون هیچ تأثیری روی کوئری‌ها و خروجی‌های حالت عادی
 */
export const useMultiBatchExcelCompare = (
  compareBatches: CompareBatchDescriptor[],
  baseFilter: ExcelFilterParams,
  activeTab: ExcelTabKey,
  enabled: boolean
) => {
  const endpointTab: ExcelTabKey = activeTab === 'reactors' ? 'tahmasbi' : activeTab;

  const queries = useQueries({
    queries: compareBatches.map((batch) => ({
      enabled: enabled && compareBatches.length > 0,
      queryKey: [
        'excel-compare-batch',
        endpointTab,
        batch.batchId,
        batch.batchNumber,
        baseFilter.reactorId ?? 'all',
        baseFilter.year ?? 'all',
        baseFilter.months ?? 'all',
        baseFilter.fromDateShamsi ?? '',
        baseFilter.toDateShamsi ?? '',
      ],
      queryFn: async () => {
        const params = {
          reactorId: baseFilter.reactorId,
          batchId: batch.batchId,
          batchIds: String(batch.batchId),
          batchNumbers: String(batch.batchNumber),
          year: baseFilter.year,
          months: baseFilter.months,
          fromDateShamsi: baseFilter.fromDateShamsi,
          toDateShamsi: baseFilter.toDateShamsi,
        };

        if (endpointTab === 'tahmasbi') {
          const res = await axios.get<ApiResponse<any>>('/api/excelreport/tahmasbi-report', { params });
          const d = res.data.data || {};
          return {
            inputAlcoholLiter: Number(d.totalAlcoholLiter || d.TotalAlcoholLiter || d.inputAlcoholLiter || 0),
            avgAlcoholDegree: Number(d.avgAlcoholDegree || d.AvgAlcoholDegree || 0),
            inputAcidLiter: Number(d.totalAcidKg || d.TotalAcidKg || d.inputAcidLiter || 0),
            outputAzeotropeLiter: Number(d.totalProductAmount || d.TotalProductAmount || d.outputAzeotropeLiter || 0),
            avgAzeotropeDegree: Number(d.avgProductDegree || d.AvgProductDegree || d.avgAzeotropeDegree || 0),
            outputWaterLiter: Number(d.totalWaterAmount || d.TotalWaterAmount || d.outputWaterLiter || 0),
            acidInjectHours: Number(d.acidInjectHours || d.AcidInjectHours || 0),
            alcoholInjectHours: Number(d.alcoholInjectHours || d.AlcoholInjectHours || 0),
            productHours: Number(d.productHours || d.ProductHours || 0),
            waterDrainHours: Number(d.waterDrainHours || d.WaterDrainHours || 0),
            netProductionHours: Number(d.netProductionHours || d.NetProductionHours || 0),
            stopHours: Number(d.stopHours || d.StopHours || 0),
            totalProductionHours: Number(d.totalProductionHours || d.TotalProductionHours || 0),
            productEfficiency: Number(d.productEfficiency || d.ProductEfficiency || 0),
            waterEfficiency: Number(d.waterEfficiency || d.WaterEfficiency || 0),
            productionEfficiency: Number(d.productionEfficiency || d.ProductionEfficiency || 0),
            flowRates: (d.flowRates || d.FlowRates || []).map((f: any) => ({
              name: f.name || f.Name,
              inOperationRate: Number(f.inOperationRate || f.InOperationRate || 0),
              overallRate: Number(f.overallRate || f.OverallRate || 0),
              unit: f.unit || f.Unit || 'L/h',
            })),
          } as TahmasbiSummaryData;
        }

        if (endpointTab === 'monthly') {
          const res = await axios.get<ApiResponse<any[]>>('/api/excelreport/monthly-production', { params });
          return (res.data.data || []).map((item) => ({
            date: item.dateStr || item.DateStr,
            amount: Number(item.dailyAmount || item.DailyAmount || 0),
            sharePercent: Number(item.sharePercent || item.SharePercent || 0),
            cumulative: Number(item.cumulativeAmount || item.CumulativeAmount || 0),
          })) as MonthlyProductionItem[];
        }

        if (endpointTab === 'stability') {
          const res = await axios.get<ApiResponse<any[]>>('/api/excelreport/quality-stability', { params });
          return (res.data.data || []).map((item) => ({
            code: item.code || item.Code,
            rangeName: item.rangeName || item.RangeName,
            volumeLiter: Number(item.volumeLiter || item.VolumeLiter || 0),
            volumePercent: Number(item.volumePercent || item.VolumePercent || 0),
            hours: Number(item.hours || item.Hours || 0),
            hoursPercent: Number(item.hoursPercent || item.HoursPercent || 0),
            ratePerHour: Number(item.ratePerHour || item.RatePerHour || 0),
          })) as QualityStabilityBracket[];
        }

        if (endpointTab === 'breakdown') {
          const res = await axios.get<ApiResponse<any>>('/api/excelreport/breakdown', { params });
          const d = res.data.data || {};
          return {
            productionHours: Number(d.productionHours || d.ProductionHours || 0),
            totalStopHours: Number(d.totalStopHours || d.TotalStopHours || 0),
            inProcessStopHours: Number(d.inProcessStopHours || d.InProcessStopHours || 0),
            standbyStopHours: Number(d.standbyStopHours || d.StandbyStopHours || 0),
            monthlyBreakdown: (d.monthlyBreakdown || d.MonthlyBreakdown || []).map((m: any) => ({
              monthNumber: m.monthNumber || m.MonthNumber,
              monthName: m.monthName || m.MonthName,
              year: baseFilter.year ?? 1405,
              productionHours: Number(m.productionHours || m.ProductionHours || 0),
              stopHours: Number(m.stopHours || m.StopHours || 0),
              availabilityPercent: Number(m.availabilityPercent || m.AvailabilityPercent || 0),
            })),
            stopReasons: (d.stopReasons || d.StopReasons || []).map((r: any) => ({
              reason: r.reason || r.Reason,
              hours: Number(r.hours || r.Hours || 0),
              percent: Number(r.percent || r.Percent || 0),
            })),
            occurrenceTypes: (d.occurrenceTypes || d.OccurrenceTypes || []).map((o: any) => ({
              occurrenceName: o.occurrenceName || o.OccurrenceName,
              hours: Number(o.hours || o.Hours || 0),
              percent: Number(o.percent || o.Percent || 0),
            })),
          } as BreakdownReportResponse;
        }

        if (endpointTab === 'massBalance') {
          const res = await axios.get<ApiResponse<any[]>>('/api/excelreport/mass-balance', { params });
          return (res.data.data || []).map((item) => ({
            component: item.component || item.Component,
            inputLiter: Number(item.inputLiter || item.InputLiter || 0),
            outputLiter: Number(item.outputLiter || item.OutputLiter || 0),
            remainingLiter: Number(item.remainingLiter || item.RemainingLiter || 0),
            theoreticalKg: Number(item.theoreticalKg || item.TheoreticalKg || 0),
            deviationLiter: Number(item.deviationLiter || item.DeviationLiter || 0),
          })) as MassBalanceItem[];
        }

        const res = await axios.get<ApiResponse<any>>('/api/excelreport/raw-logs', {
          params: { ...params, pageIndex: 1, pageSize: 15 },
        });
        const d = res.data.data || {};
        return {
          totalCount: d.totalCount || d.TotalCount || 0,
          pageIndex: d.pageIndex || d.PageIndex || 1,
          pageSize: d.pageSize || d.PageSize || 15,
          items: (d.items || d.Items || []).map((l: any) => ({
            id: l.id || l.Id,
            date: l.dateStr || l.DateStr,
            reactorNum: l.reactorNum || l.ReactorNum,
            batchNum: l.batchNum || l.BatchNum,
            inspectionTime: l.inspectionTime || l.InspectionTime,
            alcoholIn: Number(l.alcoholIn || l.AlcoholIn || 0),
            alcoholDeg: Number(l.alcoholDeg || l.AlcoholDeg || 0),
            acidIn: Number(l.acidIn || l.AcidIn || 0),
            acidNum: Number(l.acidNum || l.AcidNum || 0),
            productAmount: Number(l.productAmount || l.ProductAmount || 0),
            productDeg: Number(l.productDeg || l.ProductDeg || 0),
            waterOut: Number(l.waterOut || l.WaterOut || 0),
            reactorPress: Number(l.reactorPress || l.ReactorPress || 0),
            distilTopTemp: Number(l.distilTopTemp || l.DistilTopTemp || 0),
            refluxAmount: Number(l.refluxAmount || l.RefluxAmount || 0),
            desc: l.desc || l.Desc || '',
          })),
        } as RawLogsPagedResponse;
      },
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
    })),
  });

  const dataByBatchId = new Map<number, any>();
  compareBatches.forEach((b, idx) => {
    if (queries[idx]?.data !== undefined) {
      dataByBatchId.set(b.batchId, queries[idx].data);
    }
  });

  return {
    dataByBatchId,
    isLoading: queries.some((q) => q.isLoading),
    isFetching: queries.some((q) => q.isFetching),
  };
};
