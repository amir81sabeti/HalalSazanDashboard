// ---------------------------------------------------------------------------
// موتور محاسباتی قطعی و پیاده‌سازی دقیق هر ۲۶ قانون کسب‌وکار (BR-001 تا BR-026)
// استخراج‌شده از مهندسی معکوس ۱۰ گزارش عملکرد شرکت حلال‌سازان شرق (۱۴۰۰ تا ۱۴۰۴)
// ---------------------------------------------------------------------------
import {
  TahmasbiSummaryData,
  QualityStabilityBracket,
  StopMatrixItem,
} from '@/services/data/excelReportData';
import { BreakdownReportResponse } from '@/services/queries/useExcelReportData';

export interface ReactorReportBundle {
  reactorNumber: 3 | 4; // BR-025: ReactorId=1 -> 3, ReactorId=2 -> 4
  tahmasbi: TahmasbiSummaryData;
  breakdown: BreakdownReportResponse;
  stability: QualityStabilityBracket[];
}

export interface ManagementReportInput {
  year: number;
  selectedMonths: number[]; // empty = کل سال
  selectedBatchNumbers: number[];
  r3: ReactorReportBundle;
  r4: ReactorReportBundle;
  prevYearR3?: ReactorReportBundle | null;
  prevYearR4?: ReactorReportBundle | null;
}

export interface StoichiometryRow {
  label: string;
  acidLiter: number;
  acidMol: number;
  pureAlcoholLiter: number;
  pureAlcoholMol: number;
  nominalEaLiter: number;
  nominalEaMol: number;
  actualEaLiter: number;
  actualEaMol: number;
  efficiencyPct: number;
}

export interface StopMatrixRowCell {
  hours: number;
  percent: number;
  incidentCount: number;
  avgHours: number;
}

export interface StopMatrixTable {
  reactorLabel: string;
  reasons: string[];
  inProcess: Record<string, StopMatrixRowCell>;
  between: Record<string, StopMatrixRowCell>;
  total: Record<string, StopMatrixRowCell>;
}

export interface YoYComparisonRow {
  reactorLabel: string;
  prevYear: number;
  currYear: number;
  prevProdPct: number;
  currProdPct: number;
  diffProdPct: number;
  prevStopPct: number;
  currStopPct: number;
  diffStopPct: number;
  prevSpeed: number;
  currSpeed: number;
  diffSpeedPct: number;
  prevDegree: number;
  currDegree: number;
  diffDegreePct: number;
  prevEff: number;
  currEff: number;
  diffEffPct: number;
}

export const PERSIAN_MONTH_NAMES: Record<number, string> = {
  1: 'فروردین',
  2: 'اردیبهشت',
  3: 'خرداد',
  4: 'تیر',
  5: 'مرداد',
  6: 'شهریور',
  7: 'مهر',
  8: 'آبان',
  9: 'آذر',
  10: 'دی',
  11: 'بهمن',
  12: 'اسفند',
};

export const STANDARD_STOP_REASONS = [
  'کمبود مواد اولیه',
  'تصفیه RF',
  'تعطیلات توافقی',
  'تعمیرات اضطراری',
  'تعمیرات پیشگیرانه',
  'خواب تولید',
  'عوامل خارجی',
];

/** تبدیل ارقام لاتین به فارسی */
export const toFaDigits = (val: string | number): string =>
  String(val).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

/** فرمت عدد با جداکننده هزارگان و ارقام فارسی */
export const fmtFaNum = (val: number | undefined | null, decimals = 0): string => {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n)) return '۰';
  return toFaDigits(
    n.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
};

/** فرمت ساعت اعشاری به HH:mm فارسی */
export const fmtHoursHMM = (decimalHours: number): string => {
  if (!Number.isFinite(decimalHours) || decimalHours <= 0) return '۰:۰۰';
  const totalMins = Math.round(decimalHours * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return toFaDigits(`${h}:${String(m).padStart(2, '0')}`);
};

/** فرمت ساعت به «X روز و Y ساعت» (F-06) */
export const fmtDaysAndHours = (hours: number): string => {
  if (!Number.isFinite(hours) || hours <= 0) return '۰ ساعت';
  const rounded = Math.round(hours);
  const d = Math.floor(rounded / 24);
  const h = rounded % 24;
  if (d === 0) return `${toFaDigits(h)} ساعت`;
  if (h === 0) return `${toFaDigits(d)} روز`;
  return `${toFaDigits(d)} روز و ${toFaDigits(h)} ساعت`;
};

/** ساخت عنوان دقیق دوره بر اساس فیلتر سال و ماه‌ها */
export const buildPeriodTitle = (year: number, selectedMonths: number[], selectedBatches: number[]): {
  coverTitle: string;
  headerTitle: string;
  periodPhrase: string;
} => {
  const sorted = [...selectedMonths].sort((a, b) => a - b);
  const faYear = toFaDigits(year);
  let periodPhrase = `سال ${faYear}`;

  if (sorted.length > 0 && sorted.length < 12) {
    const isConsecutiveFrom1 = sorted.every((m, idx) => m === idx + 1);
    if (sorted.length === 1) {
      periodPhrase = `${PERSIAN_MONTH_NAMES[sorted[0]]} ماه سال ${faYear}`;
    } else if (isConsecutiveFrom1) {
      const names: Record<number, string> = {
        2: 'دو ماهه اول',
        3: 'سه ماهه اول',
        4: 'چهار ماهه اول',
        5: 'پنج ماهه اول',
        6: 'شش ماهه اول',
        7: 'هفت ماهه اول',
        8: 'هشت ماهه اول',
        9: 'نه ماهه',
        10: 'ده ماهه',
        11: 'یازده ماهه',
      };
      periodPhrase = `${names[sorted.length] ?? `${toFaDigits(sorted.length)} ماهه اول`} سال ${faYear}`;
    } else {
      const first = PERSIAN_MONTH_NAMES[sorted[0]];
      const last = PERSIAN_MONTH_NAMES[sorted[sorted.length - 1]];
      periodPhrase = `دوره ${first} تا ${last} سال ${faYear}`;
    }
  }

  if (selectedBatches.length > 0) {
    periodPhrase += ` (بچ‌های ${selectedBatches.map(toFaDigits).join('، ')})`;
  }

  return {
    coverTitle: `گزارش عملکرد ${periodPhrase}`,
    headerTitle: `گزارش عملکرد ${periodPhrase} شرکت حلال سازان شرق`,
    periodPhrase,
  };
};

/**
 * ضریب تبدیل درجه الکل و آزئوتروپ مطابق شیت kholoos (F-14 و F-18)
 */
const getAlcoholPurityFactor = (deg: number): number => {
  const r = Math.round(deg);
  if (r >= 96) return 0.94;
  if (r === 95) return 0.925;
  if (r === 94) return 0.91;
  if (r === 93) return 0.9;
  if (r === 92) return 0.88;
  if (r === 91) return 0.87;
  if (r === 90) return 0.855;
  return Math.max(0, Math.min(1, (deg - 3) / 100));
};

const getAzeotropePurityFactor = (deg: number): number => {
  const r = Math.round(deg);
  if (r >= 90) return 0.815;
  if (r === 89) return 0.809;
  if (r === 88) return 0.804;
  if (r === 87) return 0.799;
  if (r === 86) return 0.795;
  if (r === 85) return 0.79109;
  if (r === 84) return 0.78945;
  if (r === 83) return 0.78382;
  if (r === 82) return 0.778;
  return Math.max(0, Math.min(1, (deg - 5.2) / 100));
};

/**
 * محاسبه دقیق استوکیومتری مولی (F-13 تا F-20)
 */
export const computeStoichiometry = (label: string, t: TahmasbiSummaryData): StoichiometryRow => {
  const acidLiter = t.inputAcidLiter || 0;
  const acidMol = acidLiter * (1000 / 60.05); // 16.652790
  const pureAlcoholLiter = (t.inputAlcoholLiter || 0) * getAlcoholPurityFactor(t.avgAlcoholDegree || 93);
  const pureAlcoholMol = pureAlcoholLiter * (800 / 46.07); // 17.364880
  const nominalEaMol = acidMol;
  const nominalEaLiter = nominalEaMol * (88.11 / 1000); // 0.088110
  const actualEaLiter = (t.outputAzeotropeLiter || 0) * getAzeotropePurityFactor(t.avgAzeotropeDegree || 84);
  const actualEaMol = actualEaLiter * (1000 / 88.11); // 11.349450
  const efficiencyPct = nominalEaMol > 0 ? (actualEaMol / nominalEaMol) * 100 : 0;

  return {
    label,
    acidLiter,
    acidMol,
    pureAlcoholLiter,
    pureAlcoholMol,
    nominalEaLiter,
    nominalEaMol,
    actualEaLiter,
    actualEaMol,
    efficiencyPct,
  };
};

/** نرمال‌سازی عنوان علت توقف دیتابیس به ۷ عنوان استاندارد گزارش */
const normalizeStopReason = (raw: string): string => {
  const s = (raw || '').trim();
  if (s.includes('تعطیلات')) return 'تعطیلات توافقی';
  if (s.includes('مواد')) return 'کمبود مواد اولیه';
  if (s.includes('RF') || s.includes('تصفیه')) return 'تصفیه RF';
  if (s.includes('اضطراری')) return 'تعمیرات اضطراری';
  if (s.includes('پیشگیرانه')) return 'تعمیرات پیشگیرانه';
  if (s.includes('خواب')) return 'خواب تولید';
  if (s.includes('خارجی')) return 'عوامل خارجی';
  return s || 'عوامل خارجی';
};

/** ساخت ماتریس ۲×۷ علل توقف برای یک رآکتور */
export const buildStopMatrixTable = (reactorLabel: string, breakdown: BreakdownReportResponse): StopMatrixTable => {
  const initMap = (): Record<string, StopMatrixRowCell> => {
    const obj: Record<string, StopMatrixRowCell> = {};
    STANDARD_STOP_REASONS.forEach((r) => {
      obj[r] = { hours: 0, percent: 0, incidentCount: 0, avgHours: 0 };
    });
    return obj;
  };

  const inProcess = initMap();
  const between = initMap();
  const total = initMap();

  const matrix: StopMatrixItem[] = breakdown.stopMatrix ?? [];
  if (matrix.length > 0) {
    matrix.forEach((item) => {
      const key = normalizeStopReason(item.reason);
      if (!total[key]) return;
      const target = item.batchStopTypeId === 1 ? inProcess[key] : between[key];
      target.hours += item.hours;
      target.incidentCount += item.incidentCount;
      target.avgHours = target.incidentCount > 0 ? target.hours / target.incidentCount : 0;

      total[key].hours += item.hours;
      total[key].incidentCount += item.incidentCount;
      total[key].avgHours = total[key].incidentCount > 0 ? total[key].hours / total[key].incidentCount : 0;
    });
  } else {
    // Fallback در صورتی که SP قدیمی بدون StopMatrix برگردد
    (breakdown.stopReasons ?? []).forEach((r) => {
      const key = normalizeStopReason(r.reason);
      if (!total[key]) return;
      total[key].hours += r.hours;
      between[key].hours += r.hours;
    });
  }

  const sumRow = (row: Record<string, StopMatrixRowCell>) =>
    Object.values(row).reduce((acc, c) => acc + c.hours, 0);

  const inTotal = sumRow(inProcess);
  const betTotal = sumRow(between);
  const allTotal = sumRow(total);

  STANDARD_STOP_REASONS.forEach((k) => {
    inProcess[k].percent = inTotal > 0 ? (inProcess[k].hours / inTotal) * 100 : 0;
    between[k].percent = betTotal > 0 ? (between[k].hours / betTotal) * 100 : 0;
    total[k].percent = allTotal > 0 ? (total[k].hours / allTotal) * 100 : 0;
  });

  return {
    reactorLabel,
    reasons: STANDARD_STOP_REASONS,
    inProcess,
    between,
    total,
  };
};

/** استخراج سرعت تولید در ساعت (F-04: حجم آزئوتروپ / ساعت محصول‌گیری) */
export const getProductSpeedLh = (t: TahmasbiSummaryData): number => {
  const fromFlow = t.flowRates?.find((f) => f.name.includes('آیزوتروپ') || f.name.includes('محصول'));
  if (fromFlow && fromFlow.inOperationRate > 0) return fromFlow.inOperationRate;
  return t.productHours > 0 ? t.outputAzeotropeLiter / t.productHours : 0;
};

export interface GeneratedManagementNarrative {
  // بخش ۱
  sec1ProductionText: string; // BR-001, BR-002
  sec1SpeedText: string; // BR-003
  // بخش ۲
  sec2BatchesText: string; // BR-005, BR-006
  // بخش ۳
  sec3OverviewBullets: string[]; // BR-004, BR-007
  sec3R3MonthlyText: string; // BR-008
  sec3R3ShareText: string; // BR-009
  sec3R3TotalReasonsText: string; // BR-010
  sec3R3InProcessBullets: string[]; // BR-011
  sec3R3BetweenBullets: string[]; // BR-012
  sec3R4MonthlyText: string; // BR-008
  sec3R4ShareText: string; // BR-009
  sec3R4TotalReasonsText: string; // BR-010
  sec3R4InProcessBullets: string[]; // BR-011
  sec3R4BetweenBullets: string[]; // BR-012
  sec3ConclusionBullets: string[]; // BR-013, BR-014
  // بخش ۴
  stoichR3: StoichiometryRow;
  stoichR4: StoichiometryRow;
  stoichTotal: StoichiometryRow;
  sec4EfficiencyText: string; // BR-015, BR-016, BR-017, BR-018
  // بخش ۵
  sec5R3Text: string; // BR-019, BR-020, BR-021
  sec5R4Text: string; // BR-019, BR-020, BR-021, BR-022
  // بخش ۶
  sec6R3Text: string; // BR-023
  sec6R4Text: string; // BR-023
  sec6FinalConclusionBullets: string[]; // BR-024
  // بخش ۷ (اختیاری - BR-026)
  yoyRows: YoYComparisonRow[];
  sec7YoYBullets: string[];
  // ماتریس‌های توقف
  matrixR3: StopMatrixTable;
  matrixR4: StopMatrixTable;
}

/**
 * اجرای کامل تمام ۲۶ قانون کسب‌وکار (BR-001 تا BR-026)
 */
export const generateManagementReportNarrative = (
  input: ManagementReportInput
): GeneratedManagementNarrative => {
  const { r3, r4, prevYearR3, prevYearR4 } = input;
  const t3 = r3.tahmasbi;
  const t4 = r4.tahmasbi;
  const b3 = r3.breakdown;
  const b4 = r4.breakdown;

  // --- مقادیر پایه ---
  const totalVol = (t3.outputAzeotropeLiter || 0) + (t4.outputAzeotropeLiter || 0);
  const shareR3 = totalVol > 0 ? (t3.outputAzeotropeLiter / totalVol) * 100 : 0;
  const shareR4 = totalVol > 0 ? (t4.outputAzeotropeLiter / totalVol) * 100 : 0;
  const deg3 = Math.round(t3.avgAzeotropeDegree || 0);
  const deg4 = Math.round(t4.avgAzeotropeDegree || 0);

  const speed3 = getProductSpeedLh(t3);
  const speed4 = getProductSpeedLh(t4);
  const avgSpeed = (speed3 + speed4) / (speed3 > 0 && speed4 > 0 ? 2 : 1);

  const avail3 = (t3.netProductionHours || 0) + (b3.totalStopHours || t3.stopHours || 0);
  const avail4 = (t4.netProductionHours || 0) + (b4.totalStopHours || t4.stopHours || 0);
  const availTotal = avail3 + avail4;
  const netTotal = (t3.netProductionHours || 0) + (t4.netProductionHours || 0);
  const prodPctTotal = availTotal > 0 ? (netTotal / availTotal) * 100 : 0;
  const stopPctTotal = availTotal > 0 ? 100 - prodPctTotal : 0;

  // =========================================================================
  // BR-001 & BR-002: مقایسه تولید و کیفیت + ارجاع به ساعات تولید
  // =========================================================================
  let volCompare = '';
  if (Math.abs(shareR3 - shareR4) <= 1.0) {
    volCompare = 'میزان تولید در هر دو رآکتور تقریباً یکسان است';
  } else if (t3.outputAzeotropeLiter > t4.outputAzeotropeLiter) {
    volCompare = 'میزان تولید در رآکتور ۳ بیشتر از رآکتور ۴ می‌باشد';
  } else {
    volCompare = 'میزان تولید در رآکتور ۴ بیشتر از رآکتور ۳ می‌باشد';
  }

  let qualCompare = '';
  if (deg3 === deg4) {
    qualCompare = 'و کیفیت آزئوتروپ نیز در هر دو رآکتور یکسان است.';
  } else if (deg3 > deg4) {
    qualCompare = 'و کیفیت آزئوتروپ تولیدشده در رآکتور ۳ بهتر از رآکتور ۴ می‌باشد.';
  } else {
    qualCompare = 'و کیفیت آزئوتروپ تولیدشده در رآکتور ۴ بهتر از رآکتور ۳ می‌باشد.';
  }

  let sec1ProductionText = `همانطور که از جدول بالا مشخص است، ${volCompare} ${qualCompare}`;

  // BR-002
  const diffNetHrs = Math.abs((t3.netProductionHours || 0) - (t4.netProductionHours || 0));
  const volWinner = t3.outputAzeotropeLiter >= t4.outputAzeotropeLiter ? 3 : 4;
  const netWinner = (t3.netProductionHours || 0) >= (t4.netProductionHours || 0) ? 3 : 4;
  if (volWinner === netWinner && diffNetHrs > 24 && Math.abs(shareR3 - shareR4) > 1.0) {
    const diffDays = Math.round(diffNetHrs / 24);
    const loser = volWinner === 3 ? 4 : 3;
    sec1ProductionText += ` افزایش میزان تولید در رآکتور ${toFaDigits(volWinner)} به دلیل مدت زمان تولید بیشتر (حدود ${toFaDigits(diffDays)} روز) نسبت به رآکتور ${toFaDigits(loser)} است که در جدول زیر مشخص شده و دلیل این امر در بخش توقفات بررسی می‌گردد.`;
  }

  // =========================================================================
  // BR-003: ارزیابی سرعت تولید و مقایسه عملکرد ساعتی
  // =========================================================================
  let sec1SpeedText = '';
  const speedSummary =
    Math.abs(speed3 - speed4) <= 5
      ? `میانگین سرعت تولید در هر دو رآکتور (${fmtFaNum(speed3, 0)} در برابر ${fmtFaNum(speed4, 0)} لیتر در ساعت) تقریباً یکسان بوده است.`
      : `میانگین سرعت تولید در رآکتور ${toFaDigits(speed3 > speed4 ? 3 : 4)} (${fmtFaNum(Math.max(speed3, speed4), 0)} لیتر در ساعت) بیشتر از رآکتور ${toFaDigits(speed3 > speed4 ? 4 : 3)} (${fmtFaNum(Math.min(speed3, speed4), 0)} لیتر در ساعت) بوده است.`;

  if (prodPctTotal < 40) {
    sec1SpeedText = `با توجه به جدول فوق مشخص می‌گردد که به دلیل توقفات بسیار زیاد اتفاق افتاده، زمان تولید نسبت به زمان کل در دسترس افت چشمگیری داشته است (${fmtFaNum(prodPctTotal, 1)} درصد تولید). همچنین ${speedSummary} برای نتیجه‌گیری بهتر، سایر عوامل مؤثر در توقفات در قسمت‌های بعد مورد بررسی قرار می‌گیرد.`;
  } else if (Math.abs(speed3 - speed4) <= 5) {
    sec1SpeedText = `با توجه به جدول فوق مشخص می‌گردد که عملکرد هر دو رآکتور در زمان، میزان تولید و همچنین ${speedSummary} برای نتیجه‌گیری بهتر، تعداد بچ‌های تولیدی و متوسط زمانی هر بچ در ادامه بررسی می‌گردد.`;
  } else {
    const faster = speed3 > speed4 ? 3 : 4;
    sec1SpeedText = `با توجه به جدول فوق مشخص می‌شود که ${speedSummary} این برتری می‌تواند ناشی از پیوسته‌تر بودن تولید و شرایط بهتر انتقال حرارت و محصول‌گیری در رآکتور ${toFaDigits(faster)} باشد.`;
  }

  // =========================================================================
  // BR-005 & BR-006: تعداد بچ و ماندگاری
  // =========================================================================
  const bc3 = t3.batchCount || 0;
  const bc4 = t4.batchCount || 0;
  const avgBatch3 = bc3 > 0 ? t3.netProductionHours / bc3 : 0;
  const avgBatch4 = bc4 > 0 ? t4.netProductionHours / bc4 : 0;
  const avgBatchAll = bc3 + bc4 > 0 ? netTotal / (bc3 + bc4) : 0;

  let sec2BatchesText = '';
  if (bc3 === bc4 && bc3 > 0) {
    const longerR = avgBatch3 >= avgBatch4 ? 3 : 4;
    sec2BatchesText = `همانطور که از جدول بالا مشخص است، تعداد بچ‌های تولیدشده در رآکتور ۳ و رآکتور ۴ یکسان است (${toFaDigits(bc3)} بچ) ولی میانگین زمان ماندگاری هر بچ در رآکتور ${toFaDigits(longerR)} بیشتر است که نشان‌دهنده سهم بیشتر تولید پیوسته در این رآکتور می‌باشد.`;
  } else if (bc3 !== bc4) {
    const moreBatchR = bc3 > bc4 ? 3 : 4;
    const lessBatchR = moreBatchR === 3 ? 4 : 3;
    const longerR = avgBatch3 >= avgBatch4 ? 3 : 4;
    sec2BatchesText = `همانطور که از جدول بالا مشخص است، تعداد بچ‌های تولیدشده در رآکتور ${toFaDigits(moreBatchR)} (${toFaDigits(Math.max(bc3, bc4))} بچ) بیشتر از رآکتور ${toFaDigits(lessBatchR)} (${toFaDigits(Math.min(bc3, bc4))} بچ) است و از طرفی میانگین زمان تولید هر بچ در رآکتور ${toFaDigits(longerR)} (${fmtDaysAndHours(Math.max(avgBatch3, avgBatch4))}) طولانی‌تر است که ناشی از تولید پیوسته و کاهش زمان‌های تخلیه، بارگیری مجدد و حرارت شروع واکنش می‌باشد.`;
  } else {
    sec2BatchesText = 'در بازه انتخاب‌شده، اطلاعات بچ تولیدی ثبت نشده است.';
  }

  // BR-006: مقایسه با دوره قبل
  if (prevYearR3 && prevYearR4) {
    const pBc = (prevYearR3.tahmasbi.batchCount || 0) + (prevYearR4.tahmasbi.batchCount || 0);
    const pNet = (prevYearR3.tahmasbi.netProductionHours || 0) + (prevYearR4.tahmasbi.netProductionHours || 0);
    const prevAvgDays = pBc > 0 ? pNet / pBc / 24 : 0;
    const currAvgDays = avgBatchAll / 24;
    if (prevAvgDays > 0 && Math.abs(currAvgDays - prevAvgDays) >= 0.5) {
      const dir = currAvgDays < prevAvgDays ? 'تقلیل' : 'افزایش';
      sec2BatchesText += ` همچنین میانگین زمانی هر بچ نسبت به دوره مشابه سال قبل از حدود ${fmtFaNum(prevAvgDays, 1)} روز به ${fmtFaNum(currAvgDays, 1)} روز ${dir} یافته است.`;
    }
  }
  sec2BatchesText += ' برای نتیجه‌گیری بهتر عملکرد دو رآکتور باید میزان توقفات بین تولید و حین تولید بررسی و مقایسه گردد.';

  // =========================================================================
  // BR-004 & BR-007: بررسی کلی توقفات
  // =========================================================================
  const bet3 = b3.standbyStopHours || 0;
  const bet4 = b4.standbyStopHours || 0;
  const in3 = b3.inProcessStopHours || 0;
  const in4 = b4.inProcessStopHours || 0;

  const sec3OverviewBullets: string[] = [];
  const maxBet = Math.max(bet3, bet4, 1);
  if (Math.abs(bet3 - bet4) / maxBet < 0.05) {
    sec3OverviewBullets.push('میزان توقفات بین تولید در رآکتور ۳ و رآکتور ۴ تقریباً یکسان است و اختلاف چندانی ندارد.');
  } else {
    const higherB = bet3 > bet4 ? 3 : 4;
    const lowerB = higherB === 3 ? 4 : 3;
    sec3OverviewBullets.push(
      `میزان توقفات بین تولید در رآکتور ${toFaDigits(higherB)} (${fmtHoursHMM(Math.max(bet3, bet4))} ساعت) بیشتر از رآکتور ${toFaDigits(lowerB)} (${fmtHoursHMM(Math.min(bet3, bet4))} ساعت) است که مستقیماً بر حجم تولید آزئوتروپ اثر گذاشته است.`
    );
  }

  const maxIn = Math.max(in3, in4, 1);
  if (Math.abs(in3 - in4) / maxIn < 0.05) {
    sec3OverviewBullets.push('میزان توقفات حین تولید در هر دو رآکتور تقریباً یکسان بوده و اختلاف معناداری مشاهده نمی‌شود.');
  } else {
    const higherI = in3 > in4 ? 3 : 4;
    const lowerI = higherI === 3 ? 4 : 3;
    sec3OverviewBullets.push(
      `میزان توقفات حین تولید در رآکتور ${toFaDigits(higherI)} (${fmtHoursHMM(Math.max(in3, in4))} ساعت) بیشتر از رآکتور ${toFaDigits(lowerI)} (${fmtHoursHMM(Math.min(in3, in4))} ساعت) می‌باشد.`
    );
  }

  // BR-004
  let capPhrase = '';
  if (prodPctTotal < 38) capPhrase = 'در این دوره با ظرفیت حدود یک‌سوم تولید صورت گرفته است.';
  else if (prodPctTotal < 48) capPhrase = 'در این دوره با ظرفیت کمتر از نصف تولید صورت گرفته است.';
  else if (prodPctTotal <= 58) capPhrase = 'در این دوره با ظرفیت نزدیک به نصف تولید صورت گرفته است.';
  else capPhrase = 'در این دوره بیش از نصف ظرفیت در دسترس صرف تولید شده است.';

  sec3OverviewBullets.push(
    `در بررسی مجموع کل توقفات و زمان قابل استفاده در تولید در هر دو رآکتور حدود ${fmtFaNum(prodPctTotal, 0)}٪ تولید و ${fmtFaNum(stopPctTotal, 0)}٪ توقف مشاهده می‌گردد؛ به عبارت دیگر ${capPhrase}`
  );

  // ماتریس ۲×۷ برای هر دو رآکتور
  const matrixR3 = buildStopMatrixTable('R3', b3);
  const matrixR4 = buildStopMatrixTable('R4', b4);

  // تابع مشترک تحلیل توقفات هر رآکتور (BR-008 تا BR-012)
  const analyzeReactorStops = (
    rNum: 3 | 4,
    t: TahmasbiSummaryData,
    b: BreakdownReportResponse,
    matrix: StopMatrixTable
  ) => {
    const rFa = toFaDigits(rNum);
    const totalAvail = (t.netProductionHours || 0) + (b.totalStopHours || 0);
    const pPct = totalAvail > 0 ? ((t.netProductionHours || 0) / totalAvail) * 100 : 0;
    const sPct = totalAvail > 0 ? ((b.totalStopHours || 0) / totalAvail) * 100 : 0;
    const betPct = b.totalStopHours > 0 ? ((b.standbyStopHours || 0) / b.totalStopHours) * 100 : 0;
    const inPct = b.totalStopHours > 0 ? ((b.inProcessStopHours || 0) / b.totalStopHours) * 100 : 0;

    // BR-008: ماه‌های پرتوقف (>50% و توقف کامل >=98%)
    const months = b.monthlyBreakdown ?? [];
    const fullStopMonths = months.filter((m) => {
      const tot = m.productionHours + m.stopHours;
      return tot > 0 && m.stopHours / tot >= 0.98;
    });
    const highStopMonths = months.filter((m) => {
      const tot = m.productionHours + m.stopHours;
      return tot > 0 && m.stopHours / tot >= 0.5 && m.stopHours / tot < 0.98;
    });
    const ratioOver50 = months.length > 0 ? (fullStopMonths.length + highStopMonths.length) / months.length : 0;

    let monthlyText = '';
    if (ratioOver50 > 0.7 && months.length >= 3) {
      monthlyText = `همانطور که در نمودار فوق برای رآکتور ${rFa} ملاحظه می‌گردد، تقریباً در تمام ماه‌های دوره یا توقف به طور کامل وجود داشته یا بیش از ۵۰٪ زمان ماه صرف توقف شده است و در مجموع حدود ${fmtFaNum(sPct, 0)}٪ زمان کل در دسترس توقف مشاهده می‌شود.`;
    } else if (highStopMonths.length > 0 || fullStopMonths.length > 0) {
      const highList = highStopMonths.map((m) => `${m.monthName} (${fmtHoursHMM(m.stopHours)} ساعت)`).join('، ');
      const fullList = fullStopMonths.map((m) => m.monthName).join('، ');
      monthlyText = `همانطور که در نمودار فوق برای رآکتور ${rFa} ملاحظه می‌گردد، `;
      if (highList) monthlyText += `بیشترین توقفاتی که همراه با تولید بوده در ماه‌های ${highList} (بیش از ۵۰٪ زمان) رخ داده است`;
      if (fullList) monthlyText += `${highList ? ' و ' : ''}در ماه‌های ${fullList} عملاً توقف کامل مشاهده می‌گردد.`;
      else monthlyText += '.';
    } else {
      monthlyText = `همانطور که در نمودار فوق برای رآکتور ${rFa} ملاحظه می‌گردد، در هیچ‌یک از ماه‌های دوره توقف از آستانه ۵۰٪ زمان کل ماه فراتر نرفته است.`;
    }
    monthlyText += ' برای بررسی دقیق‌تر لازم است گزارش توقفات در بازه‌های طولانی به تفکیک شرح عملیات و دسته‌بندی تعریف‌شده ثبت گردد.';

    // BR-009: سهم تولید/توقف و بین/حین تولید
    const shareText = `همانطور که ملاحظه می‌گردد در ${fmtFaNum(pPct, 0)}٪ مواقع (معادل ${fmtHoursHMM(t.netProductionHours)} ساعت) در رآکتور ${rFa} تولید صورت گرفته و در ${fmtFaNum(sPct, 0)}٪ مواقع (معادل ${fmtHoursHMM(b.totalStopHours)} ساعت) توقف داشته‌ایم که سهم توقف بین تولید ${fmtFaNum(betPct, 0)}٪ (معادل ${fmtHoursHMM(b.standbyStopHours)} ساعت) و توقف حین تولید ${fmtFaNum(inPct, 0)}٪ (معادل ${fmtHoursHMM(b.inProcessStopHours)} ساعت) می‌باشد.`;

    // BR-010: رتبه‌بندی ۳ تا ۴ عامل برتر کل توقف + هشدار تعطیلات توافقی
    const sortedTotal = Object.entries(matrix.total)
      .filter(([, c]) => c.hours > 0)
      .sort((a, z) => z[1].hours - a[1].hours);
    const topReasons = sortedTotal.slice(0, 4);
    const topPhrase =
      topReasons.length > 0
        ? topReasons
            .map(([name, c]) => `${name} (${fmtFaNum(c.percent, 0)}٪ معادل ${fmtHoursHMM(c.hours)} ساعت)`)
            .join('، ')
        : 'توقفی ثبت نشده است';

    const modifiableHrs =
      (matrix.total['تعطیلات توافقی']?.hours || 0) +
      (matrix.total['کمبود مواد اولیه']?.hours || 0) +
      (matrix.total['خواب تولید']?.hours || 0) +
      (matrix.total['تعمیرات اضطراری']?.hours || 0);

    let totalReasonsText = `در بررسی کل توقفات رآکتور ${rFa} مشخص می‌گردد که شاخص‌ترین و بیشترین سهم توقف‌ها به ترتیب مربوط به ${topPhrase} می‌باشد. با برنامه‌ریزی و تعدیل توقفات قابل مدیریت (به‌غیر از تصفیه RF) می‌توان بخش قابل توجهی از حدود ${fmtHoursHMM(modifiableHrs)} ساعت توقف را به زمان تولید اضافه نمود.`;

    const agreedCell = matrix.total['تعطیلات توافقی'];
    const agreedPctOfAvail = totalAvail > 0 && agreedCell ? (agreedCell.hours / totalAvail) * 100 : 0;
    if (agreedCell && (agreedPctOfAvail >= 35 || agreedCell.percent >= 60)) {
      totalReasonsText += ` از آنجایی که قسمت عمده توقفات مربوط به تعطیلات توافقی است (${fmtFaNum(agreedCell.percent, 0)}٪ توقفات) و به‌طور کلی بیان شده، مشخص نیست علت دقیق آن چیست و می‌تواند زمان سایر توقف‌ها (مانند تعمیرات پیشگیرانه، عوامل خارجی و کمبود مواد اولیه) را در خود مستتر سازد.`;
    }
    const pmCell = matrix.total['تعمیرات پیشگیرانه'];
    if (pmCell && pmCell.percent >= 30) {
      totalReasonsText += ` همچنین سهم بالای تعمیرات پیشگیرانه (${fmtFaNum(pmCell.percent, 0)}٪ از کل توقفات معادل ${fmtHoursHMM(pmCell.hours)} ساعت) شاخص است و علت و اثربخشی آن باید در تولیدات دوره بعد ارزیابی گردد.`;
    }

    // BR-011: تحلیل توقفات حین تولید
    const sortedIn = Object.entries(matrix.inProcess)
      .filter(([, c]) => c.hours > 0)
      .sort((a, z) => z[1].hours - a[1].hours);
    const inBullets: string[] = [];
    if (sortedIn.length > 0) {
      const inTopPhrase = sortedIn
        .slice(0, 3)
        .map(([n, c]) => `${n} (${fmtFaNum(c.percent, 0)}٪ معادل ${fmtHoursHMM(c.hours)} ساعت)`)
        .join(' و پس از آن ');
      inBullets.push(`در توقفات حین تولید رآکتور ${rFa} شاخص‌ترین عوامل توقف عبارتند از: ${inTopPhrase}.`);
      sortedIn.slice(0, 3).forEach(([n, c]) => {
        if (c.incidentCount > 0) {
          inBullets.push(
            `تعداد ${toFaDigits(c.incidentCount)} مورد توقف ناشی از «${n}» در حین تولید اتفاق افتاده که به طور متوسط به ازای هر مورد ${fmtHoursHMM(c.avgHours)} ساعت توقف ثبت شده است.`
          );
        }
      });
      if (inPct <= 10) {
        inBullets.push('با توجه به اینکه بیشترین زمان توقف‌ها در بین تولید اتفاق افتاده است، سهم توقف حین تولید نسبتاً ناچیز است؛ با این حال جهت کاهش آن تمهیدات زیر پیشنهاد می‌گردد:');
      }
      inBullets.push('داشتن برنامه جامع تعمیر و نگهداری پیشگیرانه (PM) و بازرسی‌های دوره‌ای به منظور حذف یا کاهش تعمیرات اضطراری حین تولید.');
      inBullets.push('شناسایی ریشه‌ای عوامل خرابی اضطراری، تهیه چک‌لیست و ثبت سوابق تعمیراتی تجهیزات کلیدی.');
      inBullets.push('برنامه‌ریزی تولید در ایام تعطیلات توافقی جهت جبران توقفات ناخواسته ناشی از عوامل خارجی (قطع آب، برق و گاز).');
    } else {
      inBullets.push(`در بازه انتخاب‌شده، توقف حین تولیدی برای رآکتور ${rFa} ثبت نشده است.`);
    }

    // BR-012: تحلیل توقفات بین تولید + هشدار RF > 40h
    const sortedBet = Object.entries(matrix.between)
      .filter(([, c]) => c.hours > 0)
      .sort((a, z) => z[1].hours - a[1].hours);
    const betBullets: string[] = [];
    if (sortedBet.length > 0) {
      const betTopPhrase = sortedBet
        .slice(0, 4)
        .map(([n, c]) => `${n} (${fmtFaNum(c.percent, 0)}٪ معادل ${fmtHoursHMM(c.hours)} ساعت)`)
        .join('، ');
      betBullets.push(`در توقفات بین تولید رآکتور ${rFa} شاخص‌ترین عوامل توقف عبارتند از: ${betTopPhrase}.`);

      const emBet = matrix.between['تعمیرات اضطراری'];
      if (emBet && emBet.incidentCount > 0) {
        betBullets.push(
          `تعداد ${toFaDigits(emBet.incidentCount)} مورد تعمیر اضطراری در بین تولید اتفاق افتاده که به طور متوسط به ازای هر مورد ${fmtHoursHMM(emBet.avgHours)} ساعت توقف بین تولید ایجاد کرده است.`
        );
      }

      const rfBet = matrix.between['تصفیه RF'];
      if (rfBet && rfBet.incidentCount > 0) {
        let rfLine = `تعداد ${toFaDigits(rfBet.incidentCount)} مورد تصفیه RF صورت پذیرفته که به طور متوسط به ازای هر تصفیه ${fmtHoursHMM(rfBet.avgHours)} ساعت توقف بین تولید ثبت شده است.`;
        if (rfBet.avgHours > 40) {
          rfLine +=
            ' طولانی بودن مدت زمان تصفیه RF نسبت به سایر دوره‌ها می‌تواند دو دلیل داشته باشد: اول اینکه در انتهای F1 بر روی پساب بارگیری RF صورت گرفته و دوم اینکه در هر نوبت توقف بیش از یک بچ تصفیه RF انجام شده است.';
        }
        betBullets.push(rfLine);
      }
    } else {
      betBullets.push(`در بازه انتخاب‌شده، توقف بین تولیدی برای رآکتور ${rFa} ثبت نشده است.`);
    }

    return { monthlyText, shareText, totalReasonsText, inBullets, betBullets };
  };

  const r3StopAnalysis = analyzeReactorStops(3, t3, b3, matrixR3);
  const r4StopAnalysis = analyzeReactorStops(4, t4, b4, matrixR4);

  // =========================================================================
  // BR-013 & BR-014: نتیجه‌گیری بخش ۳ (فنی/غیرفنی، پتانسیل ظرفیت و وضعیت PM)
  // =========================================================================
  const nonTechHrs =
    (matrixR3.total['تعطیلات توافقی']?.hours || 0) +
    (matrixR4.total['تعطیلات توافقی']?.hours || 0) +
    (matrixR3.total['کمبود مواد اولیه']?.hours || 0) +
    (matrixR4.total['کمبود مواد اولیه']?.hours || 0) +
    (matrixR3.total['خواب تولید']?.hours || 0) +
    (matrixR4.total['خواب تولید']?.hours || 0);
  const techHrs =
    (matrixR3.total['تعمیرات اضطراری']?.hours || 0) +
    (matrixR4.total['تعمیرات اضطراری']?.hours || 0) +
    (matrixR3.total['تعمیرات پیشگیرانه']?.hours || 0) +
    (matrixR4.total['تعمیرات پیشگیرانه']?.hours || 0);
  const pmTotalHrs =
    (matrixR3.total['تعمیرات پیشگیرانه']?.hours || 0) +
    (matrixR4.total['تعمیرات پیشگیرانه']?.hours || 0);
  const potentialGainLiters = Math.round((0.5 * nonTechHrs * avgSpeed) / 1000) * 1000;
  const nonTechPctAvail = availTotal > 0 ? (nonTechHrs / availTotal) * 100 : 0;

  const sec3ConclusionBullets: string[] = [];
  if (nonTechHrs >= techHrs) {
    sec3ConclusionBullets.push(
      `آنچه که از مقایسه توقفات در هر دو رآکتور می‌توان نتیجه گرفت این است که بیشتر توقفات ناشی از عوامل غیرفنی (مجموعاً ${fmtHoursHMM(nonTechHrs)} ساعت معادل ${fmtFaNum(nonTechPctAvail, 0)}٪ زمان در دسترس) می‌باشد.`
    );
  } else {
    sec3ConclusionBullets.push(
      `در این دوره سهم عمده توقفات ناشی از عوامل فنی (مجموعاً ${fmtHoursHMM(techHrs)} ساعت در برابر ${fmtHoursHMM(nonTechHrs)} ساعت عوامل غیرفنی) بوده است.`
    );
  }
  if (potentialGainLiters > 0) {
    sec3ConclusionBullets.push(
      `پیش‌بینی می‌شود چنانچه بتوان حداقل ۵۰٪ توقفات غیرفنی را کاهش داد، حدود ${fmtFaNum(potentialGainLiters, 0)} لیتر به ظرفیت تولید آزئوتروپ رآکتورهای ۳ و ۴ اضافه خواهد شد.`
    );
  }

  // BR-014
  if (pmTotalHrs < 10) {
    sec3ConclusionBullets.push('نکته حائز اهمیت عدم وجود تعمیرات پیشگیرانه (PM) ثبت‌شده در هر دو رآکتور می‌باشد که برنامه‌ریزی منظم آن جهت کاهش تعمیرات اضطراری ضروری است.');
  } else if (availTotal > 0 && pmTotalHrs / availTotal > 0.25) {
    sec3ConclusionBullets.push(
      `انجام تعمیرات پیشگیرانه به مدت طولانی (${fmtHoursHMM(pmTotalHrs)} ساعت) قابل تأمل است و اثربخشی آن بر کیفیت، سرعت و کاهش تعمیرات اضطراری باید در دوره بعد ارزیابی گردد.`
    );
  } else {
    sec3ConclusionBullets.push(
      `نکته حائز اهمیت وجود تعمیرات پیشگیرانه (${fmtHoursHMM(pmTotalHrs)} ساعت) است که انتظار می‌رود اثربخشی آن در کاهش تعمیرات اضطراری دوره‌های بعد مشهود باشد.`
    );
  }

  // =========================================================================
  // BR-015, BR-016, BR-017, BR-018: استوکیومتری مولی و راندمان
  // =========================================================================
  const stoichR3 = computeStoichiometry('رآکتور ۳', t3);
  const stoichR4 = computeStoichiometry('رآکتور ۴', t4);
  const totalAcidMol = stoichR3.acidMol + stoichR4.acidMol;
  const totalActualEaMol = stoichR3.actualEaMol + stoichR4.actualEaMol;
  const stoichTotal: StoichiometryRow = {
    label: 'مجموع / میانگین',
    acidLiter: stoichR3.acidLiter + stoichR4.acidLiter,
    acidMol: totalAcidMol,
    pureAlcoholLiter: stoichR3.pureAlcoholLiter + stoichR4.pureAlcoholLiter,
    pureAlcoholMol: stoichR3.pureAlcoholMol + stoichR4.pureAlcoholMol,
    nominalEaLiter: stoichR3.nominalEaLiter + stoichR4.nominalEaLiter,
    nominalEaMol: totalAcidMol,
    actualEaLiter: stoichR3.actualEaLiter + stoichR4.actualEaLiter,
    actualEaMol: totalActualEaMol,
    efficiencyPct: totalAcidMol > 0 ? (totalActualEaMol / totalAcidMol) * 100 : 0,
  };

  const effWinner = stoichR3.efficiencyPct >= stoichR4.efficiencyPct ? 3 : 4;
  const effLoser = effWinner === 3 ? 4 : 3;
  let sec4EfficiencyText = `همانطور که از جدول بالا مشخص می‌شود، راندمان تولید بر اساس مول واکنش‌داده شده برای رآکتور ${toFaDigits(effWinner)} (${fmtFaNum(Math.max(stoichR3.efficiencyPct, stoichR4.efficiencyPct), 1)}٪) بیشتر از رآکتور ${toFaDigits(effLoser)} (${fmtFaNum(Math.min(stoichR3.efficiencyPct, stoichR4.efficiencyPct), 1)}٪) است`;
  if ((effWinner === 3 && deg3 <= deg4) || (effWinner === 4 && deg4 <= deg3)) {
    sec4EfficiencyText += ' (علی‌رغم یکسان یا کمتر بودن درجه آزئوتروپ تولیدشده)';
  }
  sec4EfficiencyText += `. در مجموع راندمان مولی کل کارخانه ${fmtFaNum(stoichTotal.efficiencyPct, 1)}٪ برآورد می‌گردد. `;

  // BR-016 & BR-017: تحلیل الگوی بچ در برابر پیوسته بر اساس نرخ تزریق اسید
  const acidPct3 = t3.netProductionHours > 0 ? (t3.acidInjectHours / t3.netProductionHours) * 100 : 0;
  const acidPct4 = t4.netProductionHours > 0 ? (t4.acidInjectHours / t4.netProductionHours) * 100 : 0;
  if (acidPct3 <= 5 || acidPct4 <= 5) {
    const batchOnlyR = acidPct3 <= 5 ? 3 : 4;
    sec4EfficiencyText += `با توجه به سهم بسیار پایین زمان تزریق اسید در رآکتور ${toFaDigits(batchOnlyR)} (تولید عمدتاً به‌صورت بچ)، امکان مقایسه کامل تولیدات پیوسته دو رآکتور وجود ندارد؛ در تولیدات بچ به دلیل ثابت بودن مقدار اسید اولیه و کنترل ساده‌تر نسبت استوکیومتری، معمولاً راندمان مولی نسبت به تولید پیوسته بالاتر است و کنترل دقیق عدد اسیدی و کالیبراسیون کنتور تزریق اسید در تولیدات پیوسته حائز اهمیت است.`;
  } else {
    sec4EfficiencyText += `در هر دو رآکتور تزریق تدریجی اسید (تولید پیوسته) مشاهده می‌گردد؛ کنترل دقیق نسبت استوکیومتری اسید به الکل، عدد اسیدی حین تولید و جلوگیری از تزریق مازاد اسید می‌تواند راندمان مولی هر دو رآکتور را به سطح بهینه نزدیک نماید.`;
  }

  // =========================================================================
  // BR-019, BR-020, BR-021, BR-022: بخش ۵ (تزریق مواد اولیه، محصول‌گیری و آبگیری)
  // =========================================================================
  const analyzeInjection = (rNum: 3 | 4, t: TahmasbiSummaryData): string => {
    const rFa = toFaDigits(rNum);
    const net = t.netProductionHours || 1;
    const acidPct = (t.acidInjectHours / net) * 100;
    const alcPct = (t.alcoholInjectHours / net) * 100;
    const prodPct = (t.productHours / net) * 100;
    const waterPct = (t.waterDrainHours / net) * 100;

    const acidRate = t.acidInjectHours > 0 ? t.inputAcidLiter / t.acidInjectHours : 0;
    const alcRate = t.alcoholInjectHours > 0 ? t.inputAlcoholLiter / t.alcoholInjectHours : 0;
    const prodRate = t.productHours > 0 ? t.outputAzeotropeLiter / t.productHours : 0;
    const waterRate = t.waterDrainHours > 0 ? t.outputWaterLiter / t.waterDrainHours : 0;

    // BR-019
    let acidSentence = '';
    if (acidPct <= 5) {
      acidSentence = `در رآکتور ${rFa} در این دوره تزریق اسید به‌صورت یکجا/دفعتاً در ${fmtFaNum(acidPct, 1)}٪ مواقع صورت گرفته که نشان‌دهنده بچ بودن غالب تولیدات است.`;
    } else if (acidPct <= 16) {
      acidSentence = `در رآکتور ${rFa} تزریق اسید در ${fmtFaNum(acidPct, 1)}٪ مواقع با سرعت متوسط ${fmtFaNum(acidRate, 0)} لیتر در ساعت انجام شده که نشان می‌دهد بخش عمده تولیدات به‌صورت بچ بوده است.`;
    } else {
      acidSentence = `در رآکتور ${rFa} تزریق اسید به‌صورت تدریجی در ${fmtFaNum(acidPct, 1)}٪ مواقع با سرعت متوسط ${fmtFaNum(acidRate, 0)} لیتر در ساعت انجام شده که بیانگر سهم قابل توجه تولید پیوسته می‌باشد.`;
    }

    // BR-020
    let alcSentence = `همچنین تزریق الکل به‌صورت تدریجی در ${fmtFaNum(alcPct, 1)}٪ اوقات با میانگین ${fmtFaNum(alcRate, 0)} لیتر در ساعت بوده است`;
    if (alcPct >= 75) alcSentence += ' که حالت نسبتاً ایده‌آلی محسوب می‌گردد.';
    else alcSentence += '.';

    // BR-021
    let waterEval =
      waterRate < 35 || waterPct < 55
        ? 'که مطلوب نیست و با توجه به تأثیر مستقیم آبگیری بر کیفیت محصول، افزایش نرخ آبگیری موجب ارتقای درصد خلوص و سرعت تولید آزئوتروپ خواهد شد.'
        : 'که شرایط نسبتاً مطلوبی از نظر آبگیری و جداسازی فاز آبی نشان می‌دهد.';

    return `جدول بالا نشان می‌دهد ${acidSentence} ${alcSentence} بر اساس داده‌ها در ${fmtFaNum(prodPct, 1)}٪ زمان تولید، محصول‌گیری با سرعت ${fmtFaNum(prodRate, 0)} لیتر در ساعت انجام شده و در حدود ${fmtFaNum(waterPct, 1)}٪ مواقع آبگیری با میانگین سرعت ${fmtFaNum(waterRate, 0)} لیتر در ساعت صورت گرفته است ${waterEval}`;
  };

  const sec5R3Text = analyzeInjection(3, t3);
  let sec5R4Text = analyzeInjection(4, t4);

  // BR-022
  const wRate3 = t3.waterDrainHours > 0 ? t3.outputWaterLiter / t3.waterDrainHours : 0;
  const wRate4 = t4.waterDrainHours > 0 ? t4.outputWaterLiter / t4.waterDrainHours : 0;
  if (Math.abs(wRate4 - wRate3) <= 2) {
    sec5R4Text += ' در مقایسه با رآکتور ۳، شرایط تزریق و آبگیری دو رآکتور تقریباً یکسان ارزیابی می‌شود.';
  } else if (wRate4 > wRate3) {
    sec5R4Text += ' در مقایسه با رآکتور ۳، شرایط سرعت آبگیری و محصول‌گیری در رآکتور ۴ مطلوب‌تر بوده است.';
  } else {
    sec5R4Text += ' در مقایسه با رآکتور ۳، شرایط آبگیری و پایداری فرآیند در رآکتور ۳ مطلوب‌تر بوده است.';
  }

  // =========================================================================
  // BR-023 & BR-024: بخش ۶ (پایداری کیفی و نتیجه‌گیری نهایی)
  // =========================================================================
  const analyzeQuality = (rNum: 3 | 4, brackets: QualityStabilityBracket[]): { text: string; highGradeVolPct: number } => {
    const rFa = toFaDigits(rNum);
    const b1 = brackets.find((x) => x.code === 1); // 75-79
    const b2 = brackets.find((x) => x.code === 2); // 80-84
    const b3 = brackets.find((x) => x.code === 3); // 85-89
    const b4 = brackets.find((x) => x.code === 4); // >=90

    const b3Time = b3?.hoursPercent ?? 0;
    const b3Vol = b3?.volumePercent ?? 0;
    const b4Vol = b4?.volumePercent ?? 0;
    const b2Vol = b2?.volumePercent ?? 0;
    const b1Vol = b1?.volumePercent ?? 0;

    let text = `با ملاحظه نمودارها و جدول فوق مشاهده می‌گردد در رآکتور ${rFa} حدود ${fmtFaNum(b3Time, 0)}٪ مواقع با درجه بین ۸۵ تا ۹۰ درصد آزئوتروپ تولید شده که ${fmtFaNum(b3Vol, 0)}٪ میزان آزئوتروپ خروجی را تشکیل می‌دهد`;
    if (b3Vol >= 55) {
      text += ' که نسبتاً مطلوب است.';
    } else {
      text += ` و پس از آن بازه‌های ۸۰ تا ۸۴ (حدود ${fmtFaNum(b2Vol, 0)}٪) و ۷۵ تا ۷۹ (حدود ${fmtFaNum(b1Vol, 0)}٪) بیشترین سهم را دارند که شرایط چندان مطلوب نیست.`;
    }
    if (b4Vol < 10) {
      text += ` سهم تولید در بازه ۹۰ و بالاتر (${fmtFaNum(b4Vol, 1)}٪) کافی نیست و چنانچه شرایط تولید به سمت درجه ۹۰ و بالاتر سوق داده شود، به شرایط ایده‌آل نزدیک‌تر خواهیم شد.`;
    }
    return { text, highGradeVolPct: b3Vol + b4Vol };
  };

  const q3 = analyzeQuality(3, r3.stability);
  const q4 = analyzeQuality(4, r4.stability);
  let sec6R4Text = q4.text;
  if (Math.abs(q4.highGradeVolPct - q3.highGradeVolPct) > 2) {
    sec6R4Text +=
      q4.highGradeVolPct > q3.highGradeVolPct
        ? ' در مقایسه دو رآکتور، پایداری کیفی رآکتور ۴ نسبت به رآکتور ۳ مطلوب‌تر بوده است.'
        : ' در مقایسه دو رآکتور، پایداری کیفی رآکتور ۳ نسبت به رآکتور ۴ مطلوب‌تر بوده است.';
  }

  // BR-024: نتیجه‌گیری نهایی
  const sec6FinalConclusionBullets: string[] = [];
  if (Math.abs(q3.highGradeVolPct - q4.highGradeVolPct) <= 2) {
    sec6FinalConclusionBullets.push(
      `از مقایسه جداول و نمودارهای پایداری کیفی دو رآکتور می‌توان نتیجه گرفت کیفیت و پایداری تولید آزئوتروپ در هر دو رآکتور تقریباً مشابه بوده است (سهم درجه ۸۵ به بالا در رآکتور ۳ برابر ${fmtFaNum(q3.highGradeVolPct, 1)}٪ و در رآکتور ۴ برابر ${fmtFaNum(q4.highGradeVolPct, 1)}٪).`
    );
  } else {
    const qWinner = q3.highGradeVolPct > q4.highGradeVolPct ? 3 : 4;
    const qLoser = qWinner === 3 ? 4 : 3;
    sec6FinalConclusionBullets.push(
      `از مقایسه جداول و نمودارهای دو رآکتور مشخص می‌گردد تولید آزئوتروپ با درجه مطلوب (۸۵ و بالاتر) در رآکتور ${toFaDigits(qWinner)} (${fmtFaNum(Math.max(q3.highGradeVolPct, q4.highGradeVolPct), 1)}٪) بهتر از رآکتور ${toFaDigits(qLoser)} (${fmtFaNum(Math.min(q3.highGradeVolPct, q4.highGradeVolPct), 1)}٪) صورت گرفته است.`
    );
  }
  sec6FinalConclusionBullets.push(
    'اختلاف مشاهده‌شده در کیفیت، مقدار محصول و راندمان مولی دو رآکتور متأثر از سهم تولید پیوسته در برابر تولید بچ و یکسان‌سازی شرایط فنی و کنترلی (به‌ویژه کنترل دمای کندانسور و جریان تزریق اسید) می‌باشد.'
  );
  if (prodPctTotal < 40) {
    sec6FinalConclusionBullets.push(
      'چنانچه بتوان همین شرایط فرآیندی را در حجم بالای تولید (بالای ۷۰٪ زمان در دسترس) حفظ نمود، می‌توان بدون انجام تغییرات اساسی حدود ۱۰ تا ۱۵ درصد به بهره‌وری و میزان تولید اضافه کرد.'
    );
  }
  const totalAgreedHrs =
    (matrixR3.total['تعطیلات توافقی']?.hours || 0) + (matrixR4.total['تعطیلات توافقی']?.hours || 0);
  if (availTotal > 0 && totalAgreedHrs / availTotal >= 0.35) {
    sec6FinalConclusionBullets.push(
      'وجود سهم بسیار بالای تعطیلات توافقی در هر دو رآکتور، ارزیابی دقیق سایر توقفات (به‌ویژه ممیزی اثربخشی تعمیرات پیشگیرانه و تعمیرات اضطراری حین تولید) را تحت‌الشعاع قرار داده است؛ لذا تفکیک دقیق فعالیت‌های انجام‌شده در ایام توقف توصیه می‌گردد.'
    );
  }

  // =========================================================================
  // BR-026: مقایسه با دوره مشابه سال قبل (در صورت وجود داده سال قبل)
  // =========================================================================
  const yoyRows: YoYComparisonRow[] = [];
  const sec7YoYBullets: string[] = [];

  const buildYoY = (label: string, curr: ReactorReportBundle, prev: ReactorReportBundle): YoYComparisonRow => {
    const cAvail = curr.tahmasbi.netProductionHours + curr.breakdown.totalStopHours || 1;
    const pAvail = prev.tahmasbi.netProductionHours + prev.breakdown.totalStopHours || 1;
    const cProdPct = (curr.tahmasbi.netProductionHours / cAvail) * 100;
    const pProdPct = (prev.tahmasbi.netProductionHours / pAvail) * 100;
    const cStopPct = 100 - cProdPct;
    const pStopPct = 100 - pProdPct;
    const cSpd = getProductSpeedLh(curr.tahmasbi);
    const pSpd = getProductSpeedLh(prev.tahmasbi);
    const cDeg = curr.tahmasbi.avgAzeotropeDegree || 0;
    const pDeg = prev.tahmasbi.avgAzeotropeDegree || 0;
    const cEff = computeStoichiometry(label, curr.tahmasbi).efficiencyPct;
    const pEff = computeStoichiometry(label, prev.tahmasbi).efficiencyPct;

    const rel = (c: number, p: number) => (p > 0 ? ((c - p) / p) * 100 : 0);

    return {
      reactorLabel: label,
      prevYear: input.year - 1,
      currYear: input.year,
      prevProdPct: pProdPct,
      currProdPct: cProdPct,
      diffProdPct: rel(cProdPct, pProdPct),
      prevStopPct: pStopPct,
      currStopPct: cStopPct,
      diffStopPct: rel(cStopPct, pStopPct),
      prevSpeed: pSpd,
      currSpeed: cSpd,
      diffSpeedPct: rel(cSpd, pSpd),
      prevDegree: pDeg,
      currDegree: cDeg,
      diffDegreePct: rel(cDeg, pDeg),
      prevEff: pEff,
      currEff: cEff,
      diffEffPct: cEff - pEff,
    };
  };

  if (prevYearR3 && prevYearR3.tahmasbi.outputAzeotropeLiter > 0) {
    const row3 = buildYoY('رآکتور ۳ (R3)', r3, prevYearR3);
    yoyRows.push(row3);
    if (row3.diffProdPct < 0 && row3.diffSpeedPct < 0 && row3.diffDegreePct < 0 && row3.diffEffPct < 0) {
      sec7YoYBullets.push(
        `در رآکتور ۳ نسبت به دوره مشابه سال ${toFaDigits(input.year - 1)} کلیه پارامترهای اصلی کاهش داشته است که علت فنی و غیرفنی آن باید بررسی گردد.`
      );
    } else {
      sec7YoYBullets.push(
        `در رآکتور ۳ نسبت به سال ${toFaDigits(input.year - 1)}، زمان تولید ${fmtFaNum(row3.diffProdPct, 1)}٪، سرعت آزئوتروپ ${fmtFaNum(row3.diffSpeedPct, 1)}٪ و راندمان مولی ${fmtFaNum(row3.diffEffPct, 1)} واحد درصد تغییر داشته است.`
      );
    }
  }

  if (prevYearR4 && prevYearR4.tahmasbi.outputAzeotropeLiter > 0) {
    const row4 = buildYoY('رآکتور ۴ (R4)', r4, prevYearR4);
    yoyRows.push(row4);
    if (row4.diffProdPct < 0 && row4.diffSpeedPct >= 0 && row4.diffEffPct >= 0) {
      sec7YoYBullets.push(
        `در رآکتور ۴ به‌جز زمان تولید و توقف (که تحت تأثیر توقفات دوره‌ای بوده)، سایر شاخص‌های کلیدی شامل سرعت آزئوتروپ (${fmtFaNum(row4.diffSpeedPct, 1)}٪) و راندمان تولید (${fmtFaNum(row4.diffEffPct, 1)} واحد درصد) بهبود داشته است.`
      );
    } else {
      sec7YoYBullets.push(
        `در رآکتور ۴ نسبت به سال ${toFaDigits(input.year - 1)}، زمان تولید ${fmtFaNum(row4.diffProdPct, 1)}٪، سرعت آزئوتروپ ${fmtFaNum(row4.diffSpeedPct, 1)}٪ و راندمان مولی ${fmtFaNum(row4.diffEffPct, 1)} واحد درصد تغییر داشته است.`
      );
    }
  }

  return {
    sec1ProductionText,
    sec1SpeedText,
    sec2BatchesText,
    sec3OverviewBullets,
    sec3R3MonthlyText: r3StopAnalysis.monthlyText,
    sec3R3ShareText: r3StopAnalysis.shareText,
    sec3R3TotalReasonsText: r3StopAnalysis.totalReasonsText,
    sec3R3InProcessBullets: r3StopAnalysis.inBullets,
    sec3R3BetweenBullets: r3StopAnalysis.betBullets,
    sec3R4MonthlyText: r4StopAnalysis.monthlyText,
    sec3R4ShareText: r4StopAnalysis.shareText,
    sec3R4TotalReasonsText: r4StopAnalysis.totalReasonsText,
    sec3R4InProcessBullets: r4StopAnalysis.inBullets,
    sec3R4BetweenBullets: r4StopAnalysis.betBullets,
    sec3ConclusionBullets,
    stoichR3,
    stoichR4,
    stoichTotal,
    sec4EfficiencyText,
    sec5R3Text,
    sec5R4Text,
    sec6R3Text: q3.text,
    sec6R4Text,
    sec6FinalConclusionBullets,
    yoyRows,
    sec7YoYBullets,
    matrixR3,
    matrixR4,
  };
};
