import * as XLSX from 'xlsx';

/**
 * جداول مرجع، ثابت‌های مولی و موتور محاسبه دقیق راندمان تولید اتیل استات
 * تطبیق ۱۰۰٪ با فرمول‌ها و مقادیر فایل اکسل: F:\File\HalalSazan\راندمان\راندمان.xlsx
 */

export const MOLAR_MASS_GRAMS = {
  aceticAcid: 60.05,
  ethanol: 46.07,
  ethylAcetate: 88.11,
  water: 18.02,
} as const;

/** جرم مولی بر حسب کیلوگرم بر مول (شیت database سلول‌های D99 تا D102) */
export const MOLAR_MASS_KG = {
  aceticAcid: 0.06005, // database!D99  = 60.05 / 1000
  ethanol: 0.04607, // database!D100 = 46.07 / 1000
  ethylAcetate: 0.08811, // database!D101 = 88.11 / 1000
  water: 0.01802, // database!D102 = 18.02 / 1000
} as const;

export const APPROX_ETHYL_FACTOR = 0.088; // input!S13 و input!S14

export interface AlcoholDegreeEntry {
  degree: number;
  alcoholPercent: number;
  waterPercent: number;
}

export interface AzeotropeDegreeEntry {
  degree: number;
  ethylAcetatePercent: number;
  alcoholPercent: number;
  waterPercent: number;
}

/** جدول ۱ — درصد وزنی الکل و آب بر اساس درجه الکل (database!A4:C49) */
export const ALCOHOL_DEGREE_TABLE: readonly AlcoholDegreeEntry[] = [
  { degree: 50, alcoholPercent: 0.45, waterPercent: 0.55 },
  { degree: 70, alcoholPercent: 0.63, waterPercent: 0.37 },
  { degree: 71, alcoholPercent: 0.64, waterPercent: 0.36 },
  { degree: 72, alcoholPercent: 0.65, waterPercent: 0.35 },
  { degree: 73, alcoholPercent: 0.66, waterPercent: 0.34 },
  { degree: 74, alcoholPercent: 0.67, waterPercent: 0.33 },
  { degree: 75, alcoholPercent: 0.68, waterPercent: 0.32 },
  { degree: 76, alcoholPercent: 0.69, waterPercent: 0.31 },
  { degree: 77, alcoholPercent: 0.7, waterPercent: 0.3 },
  { degree: 78, alcoholPercent: 0.71, waterPercent: 0.29 },
  { degree: 79, alcoholPercent: 0.72, waterPercent: 0.28 },
  { degree: 80, alcoholPercent: 0.74, waterPercent: 0.26 },
  { degree: 81, alcoholPercent: 0.75, waterPercent: 0.25 },
  { degree: 82, alcoholPercent: 0.76, waterPercent: 0.24 },
  { degree: 83, alcoholPercent: 0.77, waterPercent: 0.23 },
  { degree: 84, alcoholPercent: 0.78, waterPercent: 0.22 },
  { degree: 85, alcoholPercent: 0.79, waterPercent: 0.21 },
  { degree: 85.5, alcoholPercent: 0.8, waterPercent: 0.2 },
  { degree: 86, alcoholPercent: 0.81, waterPercent: 0.19 },
  { degree: 86.5, alcoholPercent: 0.815, waterPercent: 0.185 },
  { degree: 87, alcoholPercent: 0.82, waterPercent: 0.18 },
  { degree: 87.5, alcoholPercent: 0.825, waterPercent: 0.175 },
  { degree: 88, alcoholPercent: 0.83, waterPercent: 0.17 },
  { degree: 88.5, alcoholPercent: 0.835, waterPercent: 0.165 },
  { degree: 89, alcoholPercent: 0.84, waterPercent: 0.16 },
  { degree: 89.5, alcoholPercent: 0.85, waterPercent: 0.15 },
  { degree: 90, alcoholPercent: 0.86, waterPercent: 0.14 },
  { degree: 90.5, alcoholPercent: 0.865, waterPercent: 0.135 },
  { degree: 91, alcoholPercent: 0.87, waterPercent: 0.13 },
  { degree: 91.5, alcoholPercent: 0.875, waterPercent: 0.125 },
  { degree: 92, alcoholPercent: 0.88, waterPercent: 0.12 },
  { degree: 92.5, alcoholPercent: 0.89, waterPercent: 0.11 },
  { degree: 93, alcoholPercent: 0.9, waterPercent: 0.1 },
  { degree: 93.5, alcoholPercent: 0.905, waterPercent: 0.095 },
  { degree: 94, alcoholPercent: 0.91, waterPercent: 0.09 },
  { degree: 94.5, alcoholPercent: 0.92, waterPercent: 0.08 },
  { degree: 95, alcoholPercent: 0.93, waterPercent: 0.07 },
  { degree: 95.5, alcoholPercent: 0.935, waterPercent: 0.065 },
  { degree: 96, alcoholPercent: 0.94, waterPercent: 0.06 },
  { degree: 96.5, alcoholPercent: 0.95, waterPercent: 0.05 },
  { degree: 97, alcoholPercent: 0.96, waterPercent: 0.04 },
  { degree: 97.5, alcoholPercent: 0.965, waterPercent: 0.035 },
  { degree: 98, alcoholPercent: 0.97, waterPercent: 0.03 },
  { degree: 98.5, alcoholPercent: 0.98, waterPercent: 0.02 },
  { degree: 99, alcoholPercent: 0.99, waterPercent: 0.01 },
  { degree: 100, alcoholPercent: 1, waterPercent: 0 },
];

/** جدول ۳ — درصد وزنی اتیل استات، الکل و آب بر اساس درجه آیزوتروپ (database!A55:D96) با دقت کامل اکسل */
export const AZEOTROPE_DEGREE_TABLE: readonly AzeotropeDegreeEntry[] = [
  { degree: 0, ethylAcetatePercent: 0, alcoholPercent: 0, waterPercent: 0 },
  { degree: 60, ethylAcetatePercent: 0.6, alcoholPercent: 0.2, waterPercent: 0.2 },
  { degree: 61, ethylAcetatePercent: 0.6, alcoholPercent: 0.2, waterPercent: 0.2 },
  { degree: 62, ethylAcetatePercent: 0.6, alcoholPercent: 0.2, waterPercent: 0.2 },
  { degree: 63, ethylAcetatePercent: 0.6, alcoholPercent: 0.2, waterPercent: 0.2 },
  { degree: 64, ethylAcetatePercent: 0.6, alcoholPercent: 0.2, waterPercent: 0.2 },
  { degree: 65, ethylAcetatePercent: 0.65, alcoholPercent: 0.17, waterPercent: 0.18 },
  { degree: 66, ethylAcetatePercent: 0.65, alcoholPercent: 0.17, waterPercent: 0.18 },
  { degree: 67, ethylAcetatePercent: 0.65, alcoholPercent: 0.17, waterPercent: 0.18 },
  { degree: 68, ethylAcetatePercent: 0.65, alcoholPercent: 0.17, waterPercent: 0.18 },
  { degree: 69, ethylAcetatePercent: 0.65, alcoholPercent: 0.17, waterPercent: 0.18 },
  { degree: 70, ethylAcetatePercent: 0.7, alcoholPercent: 0.15, waterPercent: 0.15 },
  { degree: 71, ethylAcetatePercent: 0.7265563700000001, alcoholPercent: 0.22015425, waterPercent: 0.0531 },
  { degree: 72, ethylAcetatePercent: 0.74537385, alcoholPercent: 0.18077297, waterPercent: 0.0677 },
  { degree: 73, ethylAcetatePercent: 0.73807048, alcoholPercent: 0.19280476000000002, waterPercent: 0.0636 },
  { degree: 74, ethylAcetatePercent: 0.7234960199999999, alcoholPercent: 0.20851077, waterPercent: 0.0679 },
  { degree: 75, ethylAcetatePercent: 0.75, alcoholPercent: 0.12, waterPercent: 0.13 },
  { degree: 76, ethylAcetatePercent: 0.75346068, alcoholPercent: 0.1559299, waterPercent: 0.0746 },
  { degree: 77, ethylAcetatePercent: 0.77572439, alcoholPercent: 0.15308272, waterPercent: 0.0711 },
  { degree: 78, ethylAcetatePercent: 0.8055844999999999, alcoholPercent: 0.1113238, waterPercent: 0.083 },
  { degree: 79, ethylAcetatePercent: 0.83172956, alcoholPercent: 0.07637962, waterPercent: 0.0918 },
  { degree: 80, ethylAcetatePercent: 0.82715661, alcoholPercent: 0.08805186, waterPercent: 0.0847 },
  { degree: 81, ethylAcetatePercent: 0.8373123, alcoholPercent: 0.0755964, waterPercent: 0.087 },
  { degree: 82, ethylAcetatePercent: 0.83447325, alcoholPercent: 0.0759357, waterPercent: 0.0895 },
  { degree: 83, ethylAcetatePercent: 0.8806957599999999, alcoholPercent: 0.04841132, waterPercent: 0.0708 },
  { degree: 84, ethylAcetatePercent: 0.88702592, alcoholPercent: 0.04643968, waterPercent: 0.0656 },
  { degree: 85, ethylAcetatePercent: 0.88886508, alcoholPercent: 0.04240302, waterPercent: 0.0598 },
  { degree: 86, ethylAcetatePercent: 0.87788619, alcoholPercent: 0.04992102, waterPercent: 0.0721 },
  { degree: 87, ethylAcetatePercent: 0.90169706, alcoholPercent: 0.036109150000000007, waterPercent: 0.0621 },
  { degree: 88, ethylAcetatePercent: 0.92, alcoholPercent: 0.02, waterPercent: 0.06 },
  { degree: 89, ethylAcetatePercent: 0.9266666666666667, alcoholPercent: 0.018333333333333333, waterPercent: 0.05499999999999992 },
  { degree: 90, ethylAcetatePercent: 0.9333333333333335, alcoholPercent: 0.016666666666666666, waterPercent: 0.04999999999999988 },
  { degree: 91, ethylAcetatePercent: 0.9400000000000002, alcoholPercent: 0.015, waterPercent: 0.04499999999999983 },
  { degree: 92, ethylAcetatePercent: 0.9466666666666669, alcoholPercent: 0.013333333333333332, waterPercent: 0.039999999999999786 },
  { degree: 93, ethylAcetatePercent: 0.9533333333333336, alcoholPercent: 0.011666666666666665, waterPercent: 0.03499999999999975 },
  { degree: 94, ethylAcetatePercent: 0.9600000000000003, alcoholPercent: 0.009999999999999998, waterPercent: 0.029999999999999704 },
  { degree: 95, ethylAcetatePercent: 0.966666666666667, alcoholPercent: 0.008333333333333331, waterPercent: 0.02499999999999966 },
  { degree: 96, ethylAcetatePercent: 0.9733333333333337, alcoholPercent: 0.0066666666666666645, waterPercent: 0.01999999999999962 },
  { degree: 97, ethylAcetatePercent: 0.9800000000000004, alcoholPercent: 0.0049999999999999975, waterPercent: 0.014999999999999576 },
  { degree: 98, ethylAcetatePercent: 0.9866666666666671, alcoholPercent: 0.0033333333333333305, waterPercent: 0.009999999999999534 },
  { degree: 99, ethylAcetatePercent: 0.9933333333333338, alcoholPercent: 0.0016666666666666637, waterPercent: 0.004999999999999491 },
  { degree: 100, ethylAcetatePercent: 1, alcoholPercent: 0, waterPercent: 0 },
];

export const DEFAULT_EFFICIENCY_DENSITIES = {
  alcoholDensity: 0.8, // I6
  alcoholWaterDensity: 1, // J6
  azeotropeAlcoholDensity: 0.8, // K9
  azeotropeWaterDensity: 1, // L9
  azeotropeEthylDensity: 0.89, // M9
} as const;

export interface EfficiencyInputs {
  /** الکل واقعی ورودی - لیتر (input!B6) */
  alcoholInputLiters: number;
  /** درجه الکل (input!D6) */
  alcoholDegree: number;
  /** ضریب تبدیل الکل به کیلو - ورودی (input!I6) */
  alcoholDensity: number;
  /** ضریب تبدیل آب به کیلو - ورودی (input!J6) */
  alcoholWaterDensity: number;
  /** میزان آیزوتروپ خروجی - لیتر (input!B9) */
  azeotropeOutputLiters: number;
  /** درجه آیزوتروپ (input!C9) */
  azeotropeDegree: number;
  /** ضریب تبدیل الکل به کیلو - آیزوتروپ (input!K9) */
  azeotropeAlcoholDensity: number;
  /** ضریب تبدیل آب به کیلو - آیزوتروپ (input!L9) */
  azeotropeWaterDensity: number;
  /** ضریب تبدیل اتیل به کیلو - آیزوتروپ (input!M9) */
  azeotropeEthylDensity: number;
  /** اسید ورودی تزریق اولیه - کیلوگرم (input!B12) */
  initialAcidKg: number;
  /** اسید ورودی حین تولید (input!G12) */
  duringProductionAcid: number;
}

export type LimitingReagentType = 'acid' | 'alcohol' | 'balanced' | 'none';

export interface EfficiencyResult {
  // ---- ردیف ۶: الکل واقعی ورودی ----
  alcoholDegreeFound: boolean;
  alcoholPercent: number; // E6
  alcoholWaterPercent: number; // F6
  pureAlcoholLiters: number; // G6
  alcoholWaterLiters: number; // H6
  alcoholKg: number; // K6
  alcoholWaterKg: number; // L6
  alcoholMolar: number; // M6
  alcoholWaterMolar: number; // N6

  // ---- ردیف ۹: آیزوتروپ خروجی ----
  azeotropeDegreeFound: boolean;
  azeotropeAlcoholPercent: number; // E9
  azeotropeWaterPercent: number; // F9
  azeotropeEthylPercent: number; // G9
  azeotropeAlcoholLiters: number; // H9
  azeotropeWaterLiters: number; // I9
  azeotropeEthylLiters: number; // J9
  azeotropeAlcoholKg: number; // N9
  azeotropeWaterKg: number; // O9
  azeotropeEthylKg: number; // P9
  azeotropeAlcoholMolar: number; // Q9
  azeotropeWaterMolar: number; // R9
  azeotropeEthylMolar: number; // S9

  // ---- ردیف ۱۲: اسید استیک ورودی ----
  initialAcidMolar: number; // D12
  duringAcidMolar: number; // I12
  totalAcidMolar: number; // M12

  // ---- جمع‌بندی نهایی (ردیف‌های ۱۳ تا ۲۱) ----
  nominalEthylApprox088: number; // S13
  actualEthylApprox088: number; // S14
  totalAcidSummary: number; // E15
  totalAlcoholSummary: number; // E16
  alcoholToAcidMolarRatio: number; // H16
  totalAlcoholMolarIn: number; // I17
  totalAcidMolarIn: number; // I18
  totalAzeotropeMolarOut: number; // I19
  netWaterMolarOut: number; // I20
  nominalEthylMolar: number; // G18
  actualEthylMolar: number; // G19
  nominalEthylAmount: number; // E18
  actualEthylAmount: number; // E19
  ethylLossAmount: number; // E18 - E19
  efficiencyRatio: number; // G21
  efficiencyPercent: number; // G21 * 100
  limitingReagent: LimitingReagentType;
}

export interface EfficiencyPreset {
  id: string;
  name: string;
  shortTag: string;
  description: string;
  accentColor: 'amber' | 'emerald' | 'sky' | 'purple' | 'rose';
  inputs: EfficiencyInputs;
}

export interface SavedEfficiencyScenario {
  id: string;
  name: string;
  createdAt: string;
  inputs: EfficiencyInputs;
  efficiencyPercent: number;
}

const ALCOHOL_MAP = new Map<number, AlcoholDegreeEntry>(
  ALCOHOL_DEGREE_TABLE.map((row) => [row.degree, row])
);

const AZEOTROPE_MAP = new Map<number, AzeotropeDegreeEntry>(
  AZEOTROPE_DEGREE_TABLE.map((row) => [row.degree, row])
);

function safeNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * محاسبه دقیق راندمان تولید — تطبیق ۱۰۰٪ با فرمول‌های شیت input
 */
export function calculateProductionEfficiency(inputs: EfficiencyInputs): EfficiencyResult {
  const B6 = safeNonNegative(inputs.alcoholInputLiters);
  const D6 = inputs.alcoholDegree;
  const I6 = safeNonNegative(inputs.alcoholDensity);
  const J6 = safeNonNegative(inputs.alcoholWaterDensity);

  const B9 = safeNonNegative(inputs.azeotropeOutputLiters);
  const C9 = inputs.azeotropeDegree;
  const K9 = safeNonNegative(inputs.azeotropeAlcoholDensity);
  const L9 = safeNonNegative(inputs.azeotropeWaterDensity);
  const M9 = safeNonNegative(inputs.azeotropeEthylDensity);

  const B12 = safeNonNegative(inputs.initialAcidKg);
  const G12 = safeNonNegative(inputs.duringProductionAcid);

  // جدول ۱: درصد الکل و آب
  const alcRow = ALCOHOL_MAP.get(D6);
  const E6 = alcRow ? alcRow.alcoholPercent : 0;
  const F6 = alcRow ? alcRow.waterPercent : 0;

  // ردیف ۶: الکل ورودی
  const G6 = B6 * E6;
  const H6 = B6 * F6;
  const K6 = G6 * I6;
  const L6 = H6 * J6;
  const M6 = K6 / MOLAR_MASS_KG.ethanol;
  const N6 = L6 / MOLAR_MASS_KG.water;

  // جدول ۳: درصد اجزای آیزوتروپ
  const azeoRow = AZEOTROPE_MAP.get(C9);
  const E9 = azeoRow ? azeoRow.alcoholPercent : 0;
  const F9 = azeoRow ? azeoRow.waterPercent : 0;
  const G9 = azeoRow ? azeoRow.ethylAcetatePercent : 0;

  // ردیف ۹: آیزوتروپ خروجی
  const H9 = B9 * E9;
  const I9 = B9 * F9;
  const J9 = B9 * G9;
  const N9 = H9 * K9;
  const O9 = I9 * L9;
  const P9 = J9 * M9;
  const Q9 = N9 / MOLAR_MASS_KG.ethanol;
  const R9 = O9 / MOLAR_MASS_KG.water;
  const S9 = P9 / MOLAR_MASS_KG.ethylAcetate;

  // ردیف ۱۲: اسید استیک ورودی (فرمول دقیق اکسل بدون تغییر ضریب)
  const D12 = B12 / MOLAR_MASS_KG.aceticAcid;
  const I12 = G12 / MOLAR_MASS_KG.aceticAcid;
  const M12 = D12 + I12;

  // جمع‌بندی (ردیف‌های ۱۳ تا ۲۱)
  const I17 = M6;
  const I18 = M12;
  const I19 = S9;
  const I20 = R9 - N6;

  const G18 = Math.min(I17, I18);
  const G19 = I19;

  const E15 = I18 * MOLAR_MASS_KG.aceticAcid;
  const E16 = I17 * MOLAR_MASS_KG.ethanol;
  const H16 = I18 > 0 ? I17 / I18 : 0;

  const E18 = G18 * MOLAR_MASS_KG.ethylAcetate;
  const E19 = G19 * MOLAR_MASS_KG.ethylAcetate;
  const ethylLossAmount = E18 - E19;

  const G21 = G18 > 0 ? I19 / G18 : 0;
  const S13 = G18 * APPROX_ETHYL_FACTOR;
  const S14 = I19 * APPROX_ETHYL_FACTOR;

  let limitingReagent: LimitingReagentType = 'none';
  if (I17 === 0 && I18 === 0) {
    limitingReagent = 'none';
  } else if (Math.abs(I17 - I18) < 1e-6) {
    limitingReagent = 'balanced';
  } else if (I18 < I17) {
    limitingReagent = 'acid';
  } else {
    limitingReagent = 'alcohol';
  }

  return {
    alcoholDegreeFound: Boolean(alcRow),
    alcoholPercent: E6,
    alcoholWaterPercent: F6,
    pureAlcoholLiters: G6,
    alcoholWaterLiters: H6,
    alcoholKg: K6,
    alcoholWaterKg: L6,
    alcoholMolar: M6,
    alcoholWaterMolar: N6,

    azeotropeDegreeFound: Boolean(azeoRow),
    azeotropeAlcoholPercent: E9,
    azeotropeWaterPercent: F9,
    azeotropeEthylPercent: G9,
    azeotropeAlcoholLiters: H9,
    azeotropeWaterLiters: I9,
    azeotropeEthylLiters: J9,
    azeotropeAlcoholKg: N9,
    azeotropeWaterKg: O9,
    azeotropeEthylKg: P9,
    azeotropeAlcoholMolar: Q9,
    azeotropeWaterMolar: R9,
    azeotropeEthylMolar: S9,

    initialAcidMolar: D12,
    duringAcidMolar: I12,
    totalAcidMolar: M12,

    nominalEthylApprox088: S13,
    actualEthylApprox088: S14,
    totalAcidSummary: E15,
    totalAlcoholSummary: E16,
    alcoholToAcidMolarRatio: H16,
    totalAlcoholMolarIn: I17,
    totalAcidMolarIn: I18,
    totalAzeotropeMolarOut: I19,
    netWaterMolarOut: I20,
    nominalEthylMolar: G18,
    actualEthylMolar: G19,
    nominalEthylAmount: E18,
    actualEthylAmount: E19,
    ethylLossAmount,
    efficiencyRatio: G21,
    efficiencyPercent: G21 * 100,
    limitingReagent,
  };
}

/** ۵ سناریوی آماده (داده مرجع فایل اکسل + ۴ عدد مشابه برای تست و مقایسه) */
export const EFFICIENCY_PRESETS: readonly EfficiencyPreset[] = [
  {
    id: 'excel-baseline',
    name: 'داده مرجع فایل اکسل',
    shortTag: 'مرجع اصلی',
    description: 'اعداد دقیق ثبت‌شده در شیت input فایل راندمان.xlsx',
    accentColor: 'amber',
    inputs: {
      alcoholInputLiters: 515478,
      alcoholDegree: 94,
      ...DEFAULT_EFFICIENCY_DENSITIES,
      azeotropeOutputLiters: 766775,
      azeotropeDegree: 85,
      initialAcidKg: 442245,
      duringProductionAcid: 0,
    },
  },
  {
    id: 'high-purity',
    name: 'بچ راندمان بالا (آیزوتروپ ۸۸)',
    shortTag: 'عملکرد عالی',
    description: 'خلوص آیزوتروپ ۸۸ و الکل ۹۵ با تزریق تکمیلی اسید',
    accentColor: 'emerald',
    inputs: {
      alcoholInputLiters: 530000,
      alcoholDegree: 95,
      ...DEFAULT_EFFICIENCY_DENSITIES,
      azeotropeOutputLiters: 785000,
      azeotropeDegree: 88,
      initialAcidKg: 450000,
      duringProductionAcid: 12000,
    },
  },
  {
    id: 'during-acid',
    name: 'تزریق دو مرحله‌ای اسید',
    shortTag: 'اسید حین تولید',
    description: 'تست فعال بودن فیلد اسید ورودی حین تولید (G12)',
    accentColor: 'sky',
    inputs: {
      alcoholInputLiters: 495000,
      alcoholDegree: 94,
      ...DEFAULT_EFFICIENCY_DENSITIES,
      azeotropeOutputLiters: 740500,
      azeotropeDegree: 85,
      initialAcidKg: 410000,
      duringProductionAcid: 25000,
    },
  },
  {
    id: 'alcohol-limited',
    name: 'محدودیت الکل ورودی',
    shortTag: 'محدودکننده: الکل',
    description: 'شرایطی که مولار الکل کمتر از اسید بوده و ملاک اتیل اسمی است',
    accentColor: 'purple',
    inputs: {
      alcoholInputLiters: 460000,
      alcoholDegree: 92,
      ...DEFAULT_EFFICIENCY_DENSITIES,
      azeotropeOutputLiters: 680000,
      azeotropeDegree: 84,
      initialAcidKg: 455000,
      duringProductionAcid: 0,
    },
  },
  {
    id: 'low-efficiency',
    name: 'بچ افت راندمان (هشدار)',
    shortTag: 'نیازمند بررسی',
    description: 'شبیه‌سازی افت خلوص آیزوتروپ و کاهش بازده محصول‌گیری',
    accentColor: 'rose',
    inputs: {
      alcoholInputLiters: 508000,
      alcoholDegree: 93,
      ...DEFAULT_EFFICIENCY_DENSITIES,
      azeotropeOutputLiters: 675000,
      azeotropeDegree: 82,
      initialAcidKg: 438000,
      duringProductionAcid: 0,
    },
  },
];

export function getEfficiencyStatus(efficiencyPercent: number): {
  label: string;
  tone: 'emerald' | 'amber' | 'rose';
} {
  if (efficiencyPercent >= 92) {
    return { label: 'راندمان عالی', tone: 'emerald' };
  }
  if (efficiencyPercent >= 85) {
    return { label: 'قابل بهبود', tone: 'amber' };
  }
  return { label: 'نیازمند بررسی', tone: 'rose' };
}

export function getLimitingReagentLabel(reagent: LimitingReagentType): string {
  switch (reagent) {
    case 'acid':
      return 'اسید استیک';
    case 'alcohol':
      return 'الکل اتانول';
    case 'balanced':
      return 'متعادل (برابر)';
    default:
      return 'نامشخص';
  }
}

/** خروجی فایل اکسل مرتب شامل ورودی‌ها، محاسبات میانی و نتیجه نهایی */
export function exportEfficiencyToExcel(
  inputs: EfficiencyInputs,
  result: EfficiencyResult,
  scenarioName = 'محاسبه راندمان تولید'
): void {
  const rows: (string | number)[][] = [
    ['گزارش محاسبه راندمان تولید اتیل استات (تطبیق ۱۰۰٪ با فایل راندمان.xlsx)'],
    ['نام سناریو', scenarioName, 'تاریخ تهیه گزارش', new Date().toLocaleDateString('fa-IR')],
    [],
    ['۱. الکل واقعی ورودی (ردیف ۶)'],
    ['سلول', 'عنوان پارامتر', 'مقدار', 'واحد / توضیح'],
    ['B6', 'الکل واقعی ورودی', inputs.alcoholInputLiters, 'لیتر'],
    ['D6', 'درجه الکل', inputs.alcoholDegree, 'درجه'],
    ['E6', 'درصد وزنی الکل', result.alcoholPercent, 'نسبت (جدول ۱)'],
    ['F6', 'درصد وزنی آب', result.alcoholWaterPercent, 'نسبت (۱ − درصد الکل)'],
    ['G6', 'مقدار الکل خالص', result.pureAlcoholLiters, 'لیتر'],
    ['H6', 'مقدار آب همراه', result.alcoholWaterLiters, 'لیتر'],
    ['I6', 'ضریب تبدیل الکل به کیلو', inputs.alcoholDensity, 'کیلوگرم/لیتر'],
    ['J6', 'ضریب تبدیل آب به کیلو', inputs.alcoholWaterDensity, 'کیلوگرم/لیتر'],
    ['K6', 'کیلوگرم الکل ورودی', result.alcoholKg, 'کیلوگرم'],
    ['L6', 'کیلوگرم آب ورودی', result.alcoholWaterKg, 'کیلوگرم'],
    ['M6', 'مولار الکل ورودی', result.alcoholMolar, 'مول'],
    ['N6', 'مولار آب ورودی', result.alcoholWaterMolar, 'مول'],
    [],
    ['۲. میزان آیزوتروپ خروجی (ردیف ۹)'],
    ['سلول', 'عنوان پارامتر', 'مقدار', 'واحد / توضیح'],
    ['B9', 'میزان آیزوتروپ خروجی', inputs.azeotropeOutputLiters, 'لیتر'],
    ['C9', 'درجه آیزوتروپ', inputs.azeotropeDegree, 'درجه'],
    ['E9', 'درصد وزنی الکل', result.azeotropeAlcoholPercent, 'نسبت (جدول ۳)'],
    ['F9', 'درصد وزنی آب', result.azeotropeWaterPercent, 'نسبت (جدول ۳)'],
    ['G9', 'درصد وزنی اتیل استات', result.azeotropeEthylPercent, 'نسبت (جدول ۳)'],
    ['H9', 'مقدار الکل خروجی', result.azeotropeAlcoholLiters, 'لیتر'],
    ['I9', 'مقدار آب خروجی', result.azeotropeWaterLiters, 'لیتر'],
    ['J9', 'مقدار اتیل خروجی', result.azeotropeEthylLiters, 'لیتر'],
    ['K9', 'ضریب تبدیل الکل به کیلو', inputs.azeotropeAlcoholDensity, 'کیلوگرم/لیتر'],
    ['L9', 'ضریب تبدیل آب به کیلو', inputs.azeotropeWaterDensity, 'کیلوگرم/لیتر'],
    ['M9', 'ضریب تبدیل اتیل به کیلو', inputs.azeotropeEthylDensity, 'کیلوگرم/لیتر'],
    ['N9', 'کیلوگرم الکل آیزوتروپ', result.azeotropeAlcoholKg, 'کیلوگرم'],
    ['O9', 'کیلوگرم آب آیزوتروپ', result.azeotropeWaterKg, 'کیلوگرم'],
    ['P9', 'کیلوگرم اتیل آیزوتروپ', result.azeotropeEthylKg, 'کیلوگرم'],
    ['Q9', 'مولار الکل آیزوتروپ', result.azeotropeAlcoholMolar, 'مول'],
    ['R9', 'مولار آب آیزوتروپ', result.azeotropeWaterMolar, 'مول'],
    ['S9', 'مولار اتیل آیزوتروپ', result.azeotropeEthylMolar, 'مول'],
    [],
    ['۳. اسید استیک ورودی (ردیف ۱۲)'],
    ['سلول', 'عنوان پارامتر', 'مقدار', 'واحد / توضیح'],
    ['B12', 'اسید ورودی — تزریق اولیه', inputs.initialAcidKg, 'کیلوگرم'],
    ['D12', 'مولار اسید — تزریق اولیه', result.initialAcidMolar, 'مول'],
    ['G12', 'اسید ورودی — حین تولید', inputs.duringProductionAcid, 'مطابق فرمول اکسل'],
    ['I12', 'مولار اسید — حین تولید', result.duringAcidMolar, 'مول'],
    ['M12', 'مجموع مولار اسید', result.totalAcidMolar, 'مول'],
    [],
    ['۴. جمع‌بندی نهایی و راندمان محصول‌گیری (ردیف‌های ۱۳ تا ۲۱)'],
    ['سلول', 'عنوان پارامتر', 'مقدار', 'واحد / توضیح'],
    ['E15', 'مجموع اسید (مطابق اکسل)', result.totalAcidSummary, 'کیلوگرم'],
    ['E16', 'مجموع الکل (مطابق اکسل)', result.totalAlcoholSummary, 'کیلوگرم'],
    ['H16', 'نسبت مولی الکل به اسید', result.alcoholToAcidMolarRatio, 'نسبت'],
    ['I17', 'مجموع مولار الکل ورودی', result.totalAlcoholMolarIn, 'مول'],
    ['I18', 'مجموع مولار اسید ورودی', result.totalAcidMolarIn, 'مول'],
    ['I19', 'مجموع مولار آیزوتروپ خروجی', result.totalAzeotropeMolarOut, 'مول'],
    ['I20', 'توازن مولار آب خروجی (R9 − N6)', result.netWaterMolarOut, 'مول'],
    ['G18', 'مولار اتیل اسمی (MIN)', result.nominalEthylMolar, 'مول'],
    ['G19', 'مولار اتیل واقعی', result.actualEthylMolar, 'مول'],
    ['E18', 'اتیل اسمی (مطابق اکسل)', result.nominalEthylAmount, 'کیلوگرم معادل'],
    ['E19', 'اتیل واقعی (مطابق اکسل)', result.actualEthylAmount, 'کیلوگرم معادل'],
    ['S13', 'تقریب اتیل اسمی با ضریب ۰.۰۸۸', result.nominalEthylApprox088, 'تقریبی'],
    ['S14', 'تقریب اتیل واقعی با ضریب ۰.۰۸۸', result.actualEthylApprox088, 'تقریبی'],
    ['—', 'واکنش‌دهنده محدودکننده', getLimitingReagentLabel(result.limitingReagent), '—'],
    ['G21', 'میزان بازده محصول‌گیری (راندمان %)', Number(result.efficiencyPercent.toFixed(4)), 'درصد'],
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 10 }, { wch: 34 }, { wch: 22 }, { wch: 26 }];
  if (!ws['!views']) ws['!views'] = [{ rightToLeft: true }];
  XLSX.utils.book_append_sheet(wb, ws, 'راندمان تولید');

  const timestamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Efficiency_Report_${timestamp}.xlsx`);
}
