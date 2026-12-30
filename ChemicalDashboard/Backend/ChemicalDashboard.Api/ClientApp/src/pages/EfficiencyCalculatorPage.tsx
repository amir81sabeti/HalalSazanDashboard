import React, { useMemo, useState, useEffect } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  Calculator,
  Sparkles,
  Download,
  RotateCcw,
  Save,
  Trash2,
  Droplets,
  FlaskConical,
  Gauge,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  Scale,
  Table2,
  GitCompareArrows,
  BookOpen,
  Search,
  ArrowLeft,
  Info,
  Beaker,
  TrendingUp,
} from 'lucide-react';
import {
  ALCOHOL_DEGREE_TABLE,
  AZEOTROPE_DEGREE_TABLE,
  APPROX_ETHYL_FACTOR,
  DEFAULT_EFFICIENCY_DENSITIES,
  EFFICIENCY_PRESETS,
  MOLAR_MASS_GRAMS,
  MOLAR_MASS_KG,
  calculateProductionEfficiency,
  exportEfficiencyToExcel,
  getEfficiencyStatus,
  getLimitingReagentLabel,
  type EfficiencyInputs,
  type EfficiencyPreset,
  type SavedEfficiencyScenario,
} from '@/utils/efficiencyCalculator';
import { useToast } from '@/hooks/useToast';

const STORAGE_KEY = 'halalsazan_efficiency_saved_scenarios_v1';

type ActiveTab = 'audit' | 'compare' | 'reference';

const fmtInt = (val: number): string => {
  if (!Number.isFinite(val)) return '۰';
  return Math.round(val).toLocaleString('en-US');
};

const fmtDec = (val: number, digits = 2): string => {
  if (!Number.isFinite(val)) return '0';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
};

const fmtPct = (ratio: number, digits = 2): string => {
  if (!Number.isFinite(ratio)) return '0%';
  return `${(ratio * 100).toFixed(digits)}%`;
};

const presetToneStyles: Record<
  EfficiencyPreset['accentColor'],
  { activeBorder: string; activeBg: string; badge: string; dot: string }
> = {
  amber: {
    activeBorder: 'border-amber-400 ring-2 ring-amber-400/30',
    activeBg: 'bg-amber-500/15',
    badge: 'bg-amber-500/20 text-amber-200 border-amber-400/30',
    dot: 'bg-amber-400',
  },
  emerald: {
    activeBorder: 'border-emerald-400 ring-2 ring-emerald-400/30',
    activeBg: 'bg-emerald-500/15',
    badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
    dot: 'bg-emerald-400',
  },
  sky: {
    activeBorder: 'border-sky-400 ring-2 ring-sky-400/30',
    activeBg: 'bg-sky-500/15',
    badge: 'bg-sky-500/20 text-sky-200 border-sky-400/30',
    dot: 'bg-sky-400',
  },
  purple: {
    activeBorder: 'border-purple-400 ring-2 ring-purple-400/30',
    activeBg: 'bg-purple-500/15',
    badge: 'bg-purple-500/20 text-purple-200 border-purple-400/30',
    dot: 'bg-purple-400',
  },
  rose: {
    activeBorder: 'border-rose-400 ring-2 ring-rose-400/30',
    activeBg: 'bg-rose-500/15',
    badge: 'bg-rose-500/20 text-rose-200 border-rose-400/30',
    dot: 'bg-rose-400',
  },
};

function loadSavedScenarios(): SavedEfficiencyScenario[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as SavedEfficiencyScenario[];
  } catch {
    return [];
  }
}

export const EfficiencyCalculatorPage: React.FC = () => {
  const toast = useToast();

  const [inputs, setInputs] = useState<EfficiencyInputs>(() => ({
    ...EFFICIENCY_PRESETS[0].inputs,
  }));
  const [activePresetId, setActivePresetId] = useState<string | null>(EFFICIENCY_PRESETS[0].id);
  const [showDensities, setShowDensities] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('audit');
  const [refSearch, setRefSearch] = useState('');
  const [savedScenarios, setSavedScenarios] = useState<SavedEfficiencyScenario[]>(() =>
    loadSavedScenarios()
  );
  const [customName, setCustomName] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedScenarios));
    } catch {
      // نادیده گرفتن خطای محدودیت حافظه مرورگر
    }
  }, [savedScenarios]);

  const result = useMemo(() => calculateProductionEfficiency(inputs), [inputs]);
  const status = useMemo(() => getEfficiencyStatus(result.efficiencyPercent), [result.efficiencyPercent]);

  const presetSummaries = useMemo(
    () =>
      EFFICIENCY_PRESETS.map((preset) => ({
        preset,
        res: calculateProductionEfficiency(preset.inputs),
      })),
    []
  );

  const activeScenarioName = useMemo(() => {
    if (!activePresetId) return 'محاسبه سفارشی';
    const found = EFFICIENCY_PRESETS.find((p) => p.id === activePresetId);
    return found ? found.name : 'محاسبه سفارشی';
  }, [activePresetId]);

  const handleInputChange = <K extends keyof EfficiencyInputs>(key: K, raw: string) => {
    const parsed = parseFloat(raw);
    setInputs((prev) => ({
      ...prev,
      [key]: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
    }));
    setActivePresetId(null);
  };

  const handleDegreeChange = (key: 'alcoholDegree' | 'azeotropeDegree', raw: string) => {
    const parsed = parseFloat(raw);
    if (!Number.isFinite(parsed)) return;
    setInputs((prev) => ({ ...prev, [key]: parsed }));
    setActivePresetId(null);
  };

  const handleApplyPreset = (preset: EfficiencyPreset) => {
    setInputs({ ...preset.inputs });
    setActivePresetId(preset.id);
    toast.success(`سناریو «${preset.name}» با موفقیت بارگذاری شد.`);
  };

  const handleResetBaseline = () => {
    setInputs({ ...EFFICIENCY_PRESETS[0].inputs });
    setActivePresetId(EFFICIENCY_PRESETS[0].id);
    toast.info('مقادیر به داده مرجع فایل اکسل بازنشانی شد.');
  };

  const handleResetDensities = () => {
    setInputs((prev) => ({
      ...prev,
      ...DEFAULT_EFFICIENCY_DENSITIES,
    }));
    toast.info('ضرایب تبدیل چگالی به مقادیر پیش‌فرض (۰.۸ / ۱ / ۰.۸۹) بازنشانی شدند.');
  };

  const handleSaveScenario = () => {
    const label = customName.trim() || `محاسبه سفارشی #${savedScenarios.length + 1}`;
    const entry: SavedEfficiencyScenario = {
      id: `custom-${Date.now()}`,
      name: label,
      createdAt: new Date().toLocaleString('fa-IR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
      inputs: { ...inputs },
      efficiencyPercent: result.efficiencyPercent,
    };
    setSavedScenarios((prev) => [entry, ...prev]);
    setCustomName('');
    setActiveTab('compare');
    toast.success(`سناریو «${label}» در لیست مقایسه ذخیره شد.`);
  };

  const handleDeleteSaved = (id: string) => {
    setSavedScenarios((prev) => prev.filter((item) => item.id !== id));
    toast.info('سناریو از لیست مقایسه حذف شد.');
  };

  const handleLoadSaved = (item: SavedEfficiencyScenario) => {
    setInputs({ ...item.inputs });
    setActivePresetId(null);
    toast.success(`سناریو «${item.name}» بارگذاری شد.`);
  };

  const handleExportExcel = () => {
    exportEfficiencyToExcel(inputs, result, activeScenarioName);
    toast.success('فایل اکسل گزارش راندمان تولید با موفقیت دانلود شد.');
  };

  const hasCustomDensities =
    inputs.alcoholDensity !== DEFAULT_EFFICIENCY_DENSITIES.alcoholDensity ||
    inputs.alcoholWaterDensity !== DEFAULT_EFFICIENCY_DENSITIES.alcoholWaterDensity ||
    inputs.azeotropeAlcoholDensity !== DEFAULT_EFFICIENCY_DENSITIES.azeotropeAlcoholDensity ||
    inputs.azeotropeWaterDensity !== DEFAULT_EFFICIENCY_DENSITIES.azeotropeWaterDensity ||
    inputs.azeotropeEthylDensity !== DEFAULT_EFFICIENCY_DENSITIES.azeotropeEthylDensity;

  // ---- تنظیمات نمودار گیج راندمان ----
  const gaugeMax = useMemo(
    () => Math.max(100, Math.ceil(result.efficiencyPercent / 10) * 10),
    [result.efficiencyPercent]
  );

  const gaugeOption = useMemo(() => {
    const toneColor =
      status.tone === 'emerald' ? '#10b981' : status.tone === 'amber' ? '#f59e0b' : '#ef4444';
    const ratio85 = Math.min(1, 85 / gaugeMax);
    const ratio92 = Math.min(1, 92 / gaugeMax);

    return {
      series: [
        {
          type: 'gauge',
          startAngle: 205,
          endAngle: -25,
          min: 0,
          max: gaugeMax,
          splitNumber: 5,
          radius: '94%',
          center: ['50%', '62%'],
          progress: {
            show: true,
            width: 16,
            roundCap: true,
            itemStyle: {
              color: toneColor,
              shadowBlur: 16,
              shadowColor: `${toneColor}66`,
            },
          },
          axisLine: {
            roundCap: true,
            lineStyle: {
              width: 16,
              color: [
                [ratio85, 'rgba(239, 68, 68, 0.16)'],
                [ratio92, 'rgba(245, 158, 11, 0.20)'],
                [1, 'rgba(16, 185, 129, 0.20)'],
              ],
            },
          },
          pointer: {
            show: true,
            length: '56%',
            width: 5,
            itemStyle: {
              color: '#0f172a',
            },
          },
          anchor: {
            show: true,
            showAbove: true,
            size: 13,
            itemStyle: {
              color: '#ffffff',
              borderWidth: 4,
              borderColor: toneColor,
            },
          },
          axisTick: {
            distance: -26,
            splitNumber: 5,
            lineStyle: { width: 1.5, color: '#cbd5e1' },
          },
          splitLine: {
            distance: -30,
            length: 10,
            lineStyle: { width: 2, color: '#94a3b8' },
          },
          axisLabel: {
            distance: -10,
            color: '#64748b',
            fontSize: 10,
            fontFamily: 'BYekan',
            formatter: (v: number) => `${v}%`,
          },
          title: {
            offsetCenter: [0, '38%'],
            fontSize: 12,
            fontFamily: 'BYekan',
            color: '#475569',
            fontWeight: 'bold',
          },
          detail: {
            valueAnimation: true,
            fontSize: 34,
            fontWeight: 900,
            fontFamily: 'BYekan',
            offsetCenter: [0, '12%'],
            color: toneColor,
            formatter: (value: number) => `${value.toFixed(1)}%`,
          },
          data: [
            {
              value: Number(result.efficiencyPercent.toFixed(4)),
              name: 'میزان بازده محصول‌گیری',
            },
          ],
        },
      ],
    };
  }, [gaugeMax, result.efficiencyPercent, status.tone]);

  // ---- تنظیمات نمودار ستونی استوکیومتری مولار ----
  const molarBarOption = useMemo(() => {
    const categories = [
      'الکل ورودی\n(I17)',
      'اسید ورودی\n(I18)',
      'اتیل اسمی\n(G18)',
      'اتیل واقعی\n(G19)',
    ];
    const values = [
      Math.round(result.totalAlcoholMolarIn),
      Math.round(result.totalAcidMolarIn),
      Math.round(result.nominalEthylMolar),
      Math.round(result.actualEthylMolar),
    ];
    const colors = [
      ['#0284c7', '#38bdf8'],
      ['#d97706', '#fbbf24'],
      ['#6d28d9', '#a78bfa'],
      ['#059669', '#34d399'],
    ];

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: 'rgba(11, 19, 41, 0.96)',
        borderColor: 'rgba(56, 189, 248, 0.45)',
        borderWidth: 1,
        textStyle: { color: '#f8fafc', fontFamily: 'BYekan', fontSize: 12 },
        formatter: (params: Array<{ name: string; value: number }>) => {
          const item = params[0];
          if (!item) return '';
          return `<div style="direction:rtl;text-align:right;font-family:BYekan">
            <div style="font-weight:800;margin-bottom:4px;color:#fbbf24">${item.name.replace('\n', ' ')}</div>
            <div>مقدار مولی: <b style="font-family:monospace">${item.value.toLocaleString('en-US')}</b> مول</div>
          </div>`;
        },
      },
      grid: { top: 36, right: 20, bottom: 48, left: 20, containLabel: true },
      xAxis: {
        type: 'category',
        data: categories,
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: {
          color: '#334155',
          fontFamily: 'BYekan',
          fontSize: 11,
          fontWeight: 700,
          interval: 0,
        },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } },
        axisLabel: {
          color: '#64748b',
          fontFamily: 'BYekan',
          fontSize: 10,
          formatter: (v: number) => `${(v / 1_000_000).toFixed(1)}M`,
        },
      },
      series: [
        {
          type: 'bar',
          barWidth: '46%',
          showBackground: true,
          backgroundStyle: { color: 'rgba(226, 232, 240, 0.45)', borderRadius: [10, 10, 0, 0] },
          label: {
            show: true,
            position: 'top',
            fontFamily: 'BYekan',
            fontSize: 11,
            fontWeight: 800,
            color: '#0f172a',
            formatter: (p: { value: number }) => `${(p.value / 1_000_000).toFixed(2)}M`,
          },
          data: values.map((v, idx) => ({
            value: v,
            itemStyle: {
              borderRadius: [10, 10, 2, 2],
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: colors[idx][1] },
                  { offset: 1, color: colors[idx][0] },
                ],
              },
            },
          })),
        },
      ],
    };
  }, [
    result.actualEthylMolar,
    result.nominalEthylMolar,
    result.totalAcidMolarIn,
    result.totalAlcoholMolarIn,
  ]);

  // ---- تنظیمات نمودار دونات ترکیب آیزوتروپ خروجی ----
  const azeotropePieOption = useMemo(() => {
    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(11, 19, 41, 0.96)',
        borderColor: 'rgba(16, 185, 129, 0.45)',
        borderWidth: 1,
        textStyle: { color: '#f8fafc', fontFamily: 'BYekan', fontSize: 12 },
        formatter: (p: { name: string; value: number; percent: number }) =>
          `<div style="direction:rtl;text-align:right;font-family:BYekan">
            <div style="font-weight:800;color:#34d399;margin-bottom:3px">${p.name}</div>
            <div>مقدار: <b>${Math.round(p.value).toLocaleString('en-US')}</b> کیلوگرم</div>
            <div>سهم وزنی خروجی: <b>${p.percent}%</b></div>
          </div>`,
      },
      legend: {
        bottom: 0,
        icon: 'roundRect',
        itemWidth: 12,
        itemHeight: 12,
        textStyle: { fontFamily: 'BYekan', fontSize: 11, color: '#334155', fontWeight: 700 },
      },
      series: [
        {
          name: 'اجزای آیزوتروپ',
          type: 'pie',
          radius: ['52%', '78%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 8,
            borderColor: '#ffffff',
            borderWidth: 3,
          },
          label: {
            show: true,
            fontFamily: 'BYekan',
            fontSize: 11,
            fontWeight: 800,
            color: '#0f172a',
            formatter: '{d}%',
          },
          data: [
            {
              value: Math.max(0, result.azeotropeEthylKg),
              name: 'اتیل استات خروجی',
              itemStyle: { color: '#10b981' },
            },
            {
              value: Math.max(0, result.azeotropeWaterKg),
              name: 'آب همراه',
              itemStyle: { color: '#0ea5e9' },
            },
            {
              value: Math.max(0, result.azeotropeAlcoholKg),
              name: 'الکل همراه',
              itemStyle: { color: '#f59e0b' },
            },
          ],
        },
      ],
    };
  }, [result.azeotropeAlcoholKg, result.azeotropeEthylKg, result.azeotropeWaterKg]);

  const filteredAlcoholTable = useMemo(() => {
    const q = refSearch.trim();
    if (!q) return ALCOHOL_DEGREE_TABLE;
    return ALCOHOL_DEGREE_TABLE.filter((row) => row.degree.toString().includes(q));
  }, [refSearch]);

  const filteredAzeotropeTable = useMemo(() => {
    const q = refSearch.trim();
    if (!q) return AZEOTROPE_DEGREE_TABLE;
    return AZEOTROPE_DEGREE_TABLE.filter((row) => row.degree.toString().includes(q));
  }, [refSearch]);

  const statusBadgeClass =
    status.tone === 'emerald'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
      : status.tone === 'amber'
        ? 'bg-amber-100 text-amber-800 border-amber-200'
        : 'bg-rose-100 text-rose-800 border-rose-200';

  const lossPercent =
    result.nominalEthylAmount > 0
      ? (result.ethylLossAmount / result.nominalEthylAmount) * 100
      : 0;

  return (
    <div className="space-y-4 pb-8 select-text">
      {/* =================================================================
          بنر اصلی (Hero Banner) + دکمه‌های عملیاتی + نوار سناریوهای آماده
         ================================================================= */}
      <section
        className="relative rounded-2xl overflow-hidden border border-slate-700/70 shadow-xl p-5 lg:p-6"
        style={{
          background:
            'radial-gradient(circle at 12% 18%, rgba(245, 158, 11, 0.20), transparent 36%), radial-gradient(circle at 86% 24%, rgba(16, 185, 129, 0.20), transparent 38%), radial-gradient(circle at 60% 100%, rgba(14, 165, 233, 0.16), transparent 40%), linear-gradient(135deg, #0b1329 0%, #101f3d 55%, #091226 100%)',
        }}
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-[11px] font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>تطبیق ۱۰۰٪ فرمول‌ها و جداول با فایل اکسل راندمان.xlsx</span>
            </div>
            <h2 className="text-xl lg:text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/30 shrink-0">
                <Calculator className="w-5 h-5 text-slate-950" />
              </span>
              <span>محاسبه‌گر هوشمند راندمان تولید اتیل استات</span>
            </h2>
            <p className="text-xs lg:text-sm text-slate-300/90 max-w-2xl leading-relaxed">
              ورودی‌های الکل، آیزوتروپ و اسید استیک را وارد کنید یا یکی از سناریوهای آماده را
              انتخاب نمایید تا محاسبات استوکیومتری و میزان بازده محصول‌گیری به‌صورت لحظه‌ای انجام
              و نمایش داده شود.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="flex items-center bg-slate-900/80 border border-slate-700/80 rounded-xl p-1 gap-1">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="نام دلخواه برای ذخیره..."
                className="bg-transparent text-xs text-white placeholder:text-slate-400 px-2.5 py-1.5 w-36 sm:w-44 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveScenario}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-500 hover:bg-sky-400 text-slate-950 transition-all cursor-pointer active:scale-95"
              >
                <Save className="w-3.5 h-3.5" />
                <span>ذخیره مقایسه</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20 transition-all cursor-pointer active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>خروجی اکسل</span>
            </button>

            <button
              type="button"
              onClick={handleResetBaseline}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-600/70 transition-all cursor-pointer active:scale-95"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>بازنشانی به اکسل</span>
            </button>
          </div>
        </div>

        {/* نوار انتخاب سریع سناریوهای مشابه و مرجع */}
        <div className="mt-5 pt-4 border-t border-white/10">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
              <GitCompareArrows className="w-3.5 h-3.5 text-amber-400" />
              <span>سناریوهای آماده و اعداد مشابه برای تست سریع:</span>
            </span>
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              سناریو فعال: <strong className="text-amber-300">{activeScenarioName}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {presetSummaries.map(({ preset, res }) => {
              const isSelected = activePresetId === preset.id;
              const style = presetToneStyles[preset.accentColor];
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className={`text-right rounded-xl p-3 border transition-all cursor-pointer backdrop-blur-sm ${
                    isSelected
                      ? `${style.activeBg} ${style.activeBorder} shadow-lg`
                      : 'bg-white/[0.05] border-white/10 hover:bg-white/[0.10] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200 truncate">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                      <span className="truncate">{preset.shortTag}</span>
                    </span>
                    <span
                      className={`text-[11px] font-black px-2 py-0.5 rounded-full border ${style.badge}`}
                    >
                      {res.efficiencyPercent.toFixed(1)}%
                    </span>
                  </div>
                  <div className="text-xs font-extrabold text-white truncate">{preset.name}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                    {preset.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* =================================================================
          بخش نتایج زنده: گیج راندمان + ۶ کارت شاخص کلیدی (KPI)
         ================================================================= */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* گیج اصلی راندمان */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 ai-glow-card flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-amber-400 flex items-center justify-center">
                <Gauge className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">نتیجه نهایی راندمان</h3>
                <p className="text-[10px] text-slate-500 font-mono">input!G21 = I19 / G18</p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusBadgeClass}`}
            >
              {status.tone === 'emerald' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              <span>{status.label}</span>
            </span>
          </div>

          <div className="h-56 w-full -my-2">
            <ReactECharts option={gaugeOption} style={{ height: '100%', width: '100%' }} />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-center">
              <div className="text-[10px] text-slate-500 font-bold">مقدار دقیق (۲ رقم اعشار)</div>
              <div className="text-sm font-black text-slate-900 mt-0.5 dir-ltr">
                {result.efficiencyPercent.toFixed(2)}%
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-center">
              <div className="text-[10px] text-slate-500 font-bold">واکنش‌دهنده محدودکننده</div>
              <div className="text-xs font-black text-amber-700 mt-1">
                {getLimitingReagentLabel(result.limitingReagent)}
              </div>
            </div>
          </div>
        </div>

        {/* ۶ کارت KPI کلیدی */}
        <div className="xl:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 ai-glow-card flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500">اتیل اسمی (تئوری)</p>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">input!E18</p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                <Beaker className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight tabular-nums">
                {fmtInt(result.nominalEthylAmount)}
              </div>
              <div className="text-[11px] text-purple-700 font-bold mt-1 flex items-center justify-between">
                <span>مولار اسمی (G18):</span>
                <span className="font-mono tabular-nums">{fmtInt(result.nominalEthylMolar)}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 ai-glow-card flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500">اتیل واقعی تولیدی</p>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">input!E19</p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-emerald-700 tracking-tight tabular-nums">
                {fmtInt(result.actualEthylAmount)}
              </div>
              <div className="text-[11px] text-emerald-700 font-bold mt-1 flex items-center justify-between">
                <span>مولار واقعی (G19):</span>
                <span className="font-mono tabular-nums">{fmtInt(result.actualEthylMolar)}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 ai-glow-card flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500">اختلاف نسبت به اسمی</p>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">E18 − E19</p>
              </div>
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  result.ethylLossAmount <= 0
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div
                className={`text-2xl font-black tracking-tight tabular-nums ${
                  result.ethylLossAmount <= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {fmtInt(Math.abs(result.ethylLossAmount))}
              </div>
              <div className="text-[11px] font-bold mt-1 flex items-center justify-between text-slate-600">
                <span>{result.ethylLossAmount >= 0 ? 'افت تئوری:' : 'مازاد بر اسمی:'}</span>
                <span
                  className={`font-mono ${
                    result.ethylLossAmount <= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {Math.abs(lossPercent).toFixed(2)}%
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 ai-glow-card flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500">نسبت مولی الکل به اسید</p>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">input!H16 = I17 / I18</p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <Scale className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-indigo-700 tracking-tight tabular-nums">
                {fmtDec(result.alcoholToAcidMolarRatio, 4)}
              </div>
              <div className="text-[11px] text-slate-600 font-bold mt-1">
                {result.alcoholToAcidMolarRatio > 1.0001
                  ? 'مازاد الکل نسبت به اسید'
                  : result.alcoholToAcidMolarRatio < 0.9999 && result.alcoholToAcidMolarRatio > 0
                    ? 'کمبود الکل (محدودکننده)'
                    : 'توازن استوکیومتری'}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 ai-glow-card ai-glow-card-amber flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500">مجموع اسید ورودی</p>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">input!E15</p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <FlaskConical className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight tabular-nums">
                {fmtInt(result.totalAcidSummary)}
              </div>
              <div className="text-[11px] text-amber-700 font-bold mt-1 flex items-center justify-between">
                <span>مولار اسید (I18):</span>
                <span className="font-mono tabular-nums">{fmtInt(result.totalAcidMolarIn)}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 ai-glow-card flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500">مجموع الکل خالص ورودی</p>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">input!E16</p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
                <Droplets className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-black text-slate-900 tracking-tight tabular-nums">
                {fmtInt(result.totalAlcoholSummary)}
              </div>
              <div className="text-[11px] text-sky-700 font-bold mt-1 flex items-center justify-between">
                <span>مولار الکل (I17):</span>
                <span className="font-mono tabular-nums">{fmtInt(result.totalAlcoholMolarIn)}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          استودیوی ورود اطلاعات (۳ کارت مجزا + تنظیمات ضرایب چگالی)
         ================================================================= */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm lg:text-base font-black text-slate-900">
              ورودی‌های فرآیند تولید
            </h3>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700">
              محاسبه آنی و زنده
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowDensities((v) => !v)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              showDensities || hasCustomDensities
                ? 'bg-slate-900 text-amber-300 border-slate-700 shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              تنظیمات ضرایب تبدیل چگالی ({inputs.alcoholDensity} / {inputs.alcoholWaterDensity} /{' '}
              {inputs.azeotropeEthylDensity})
            </span>
            {showDensities ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* پنل بازشونده ضرایب چگالی */}
        {showDensities && (
          <div className="bg-slate-900 text-slate-100 rounded-2xl border border-slate-700 p-4 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <Info className="w-4 h-4" />
                <span>ضرایب تبدیل حجم به جرم (کیلوگرم بر لیتر) — مطابق سلول‌های اکسل</span>
              </div>
              <button
                type="button"
                onClick={handleResetDensities}
                className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
              >
                بازگشت به پیش‌فرض اکسل
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {[
                { key: 'alcoholDensity' as const, label: 'الکل ورودی (I6)' },
                { key: 'alcoholWaterDensity' as const, label: 'آب ورودی (J6)' },
                { key: 'azeotropeAlcoholDensity' as const, label: 'الکل آیزوتروپ (K9)' },
                { key: 'azeotropeWaterDensity' as const, label: 'آب آیزوتروپ (L9)' },
                { key: 'azeotropeEthylDensity' as const, label: 'اتیل استات (M9)' },
              ].map((item) => (
                <label key={item.key} className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-300">{item.label}</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={inputs[item.key]}
                    onChange={(e) => handleInputChange(item.key, e.target.value)}
                    className="w-full rounded-xl bg-slate-800 border border-slate-600 px-3 py-2 text-sm font-black text-white focus:border-amber-400 focus:outline-none tabular-nums"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* کارت ۱: الکل واقعی ورودی */}
          <div className="bg-white rounded-2xl border border-sky-200 shadow-sm overflow-hidden ai-glow-card flex flex-col">
            <div className="bg-gradient-to-l from-sky-600 to-blue-700 px-4 py-3 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
                  <Droplets className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="text-sm font-black">۱. الکل واقعی ورودی</h4>
                  <p className="text-[10px] text-sky-100 font-mono">input!B6 , D6</p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15">
                واحد: لیتر
              </span>
            </div>

            <div className="p-4 space-y-4 flex-1 flex flex-col justify-between">
              <div className="space-y-3">
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>الکل واقعی ورودی (لیتر)</span>
                    <span className="text-[10px] font-mono text-sky-700">
                      {fmtInt(inputs.alcoholInputLiters)} L
                    </span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={inputs.alcoholInputLiters}
                    onChange={(e) => handleInputChange('alcoholInputLiters', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-base font-black text-slate-900 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 focus:outline-none tabular-nums"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-slate-700">
                    درجه الکل (انتخاب از جدول مرجع ۱)
                  </span>
                  <select
                    value={inputs.alcoholDegree}
                    onChange={(e) => handleDegreeChange('alcoholDegree', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm font-black text-slate-900 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 focus:outline-none cursor-pointer"
                  >
                    {ALCOHOL_DEGREE_TABLE.map((row) => (
                      <option key={row.degree} value={row.degree}>
                        درجه {row.degree} — ({Math.round(row.alcoholPercent * 100)}% الکل /{' '}
                        {Math.round(row.waterPercent * 100)}% آب)
                      </option>
                    ))}
                  </select>
                </label>

                {/* نوار درصد ترکیب */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-sky-700">
                      درصد الکل (E6): {fmtPct(result.alcoholPercent, 1)}
                    </span>
                    <span className="text-cyan-700">
                      درصد آب (F6): {fmtPct(result.alcoholWaterPercent, 1)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full overflow-hidden bg-slate-100 flex">
                    <div
                      className="bg-sky-500 transition-all duration-300"
                      style={{ width: `${result.alcoholPercent * 100}%` }}
                    />
                    <div
                      className="bg-cyan-300 transition-all duration-300"
                      style={{ width: `${result.alcoholWaterPercent * 100}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* خلاصه محاسبات الکل */}
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
                <div className="rounded-xl bg-sky-50/80 border border-sky-100 p-2.5">
                  <div className="text-[10px] font-bold text-sky-700">الکل خالص (G6)</div>
                  <div className="text-xs font-black text-slate-900 mt-0.5 tabular-nums">
                    {fmtDec(result.pureAlcoholLiters, 2)} L
                  </div>
                </div>
                <div className="rounded-xl bg-sky-50/80 border border-sky-100 p-2.5">
                  <div className="text-[10px] font-bold text-sky-700">کیلوگرم الکل (K6)</div>
                  <div className="text-xs font-black text-slate-900 mt-0.5 tabular-nums">
                    {fmtDec(result.alcoholKg, 2)} kg
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5">
                  <div className="text-[10px] font-bold text-slate-500">مولار الکل (M6)</div>
                  <div className="text-xs font-black text-sky-800 mt-0.5 tabular-nums">
                    {fmtInt(result.alcoholMolar)}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5">
                  <div className="text-[10px] font-bold text-slate-500">مولار آب (N6)</div>
                  <div className="text-xs font-black text-cyan-800 mt-0.5 tabular-nums">
                    {fmtInt(result.alcoholWaterMolar)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* کارت ۲: میزان آیزوتروپ خروجی */}
          <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden ai-glow-card flex flex-col">
            <div className="bg-gradient-to-l from-emerald-600 to-teal-700 px-4 py-3 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
                  <Beaker className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="text-sm font-black">۲. میزان آیزوتروپ خروجی</h4>
                  <p className="text-[10px] text-emerald-100 font-mono">input!B9 , C9</p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15">
                واحد: لیتر
              </span>
            </div>

            <div className="p-4 space-y-4 flex-1 flex flex-col justify-between">
              <div className="space-y-3">
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>میزان آیزوتروپ خروجی (لیتر)</span>
                    <span className="text-[10px] font-mono text-emerald-700">
                      {fmtInt(inputs.azeotropeOutputLiters)} L
                    </span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={inputs.azeotropeOutputLiters}
                    onChange={(e) => handleInputChange('azeotropeOutputLiters', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-base font-black text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none tabular-nums"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-slate-700">
                    درجه آیزوتروپ (انتخاب از جدول مرجع ۳)
                  </span>
                  <select
                    value={inputs.azeotropeDegree}
                    onChange={(e) => handleDegreeChange('azeotropeDegree', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-sm font-black text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none cursor-pointer"
                  >
                    {AZEOTROPE_DEGREE_TABLE.map((row) => (
                      <option key={row.degree} value={row.degree}>
                        درجه {row.degree} — ({(row.ethylAcetatePercent * 100).toFixed(1)}% اتیل /{' '}
                        {(row.waterPercent * 100).toFixed(1)}% آب /{' '}
                        {(row.alcoholPercent * 100).toFixed(1)}% الکل)
                      </option>
                    ))}
                  </select>
                </label>

                {/* نوار ترکیب آیزوتروپ */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-bold">
                    <span className="text-emerald-700">
                      اتیل (G9): {fmtPct(result.azeotropeEthylPercent, 2)}
                    </span>
                    <span className="text-sky-700">
                      آب (F9): {fmtPct(result.azeotropeWaterPercent, 2)}
                    </span>
                    <span className="text-amber-700">
                      الکل (E9): {fmtPct(result.azeotropeAlcoholPercent, 2)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full overflow-hidden bg-slate-100 flex">
                    <div
                      className="bg-emerald-500 transition-all duration-300"
                      style={{ width: `${result.azeotropeEthylPercent * 100}%` }}
                    />
                    <div
                      className="bg-sky-400 transition-all duration-300"
                      style={{ width: `${result.azeotropeWaterPercent * 100}%` }}
                    />
                    <div
                      className="bg-amber-400 transition-all duration-300"
                      style={{ width: `${result.azeotropeAlcoholPercent * 100}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* خلاصه محاسبات آیزوتروپ */}
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
                <div className="rounded-xl bg-emerald-50/80 border border-emerald-100 p-2.5">
                  <div className="text-[10px] font-bold text-emerald-700">اتیل خروجی (J9)</div>
                  <div className="text-xs font-black text-slate-900 mt-0.5 tabular-nums">
                    {fmtDec(result.azeotropeEthylLiters, 2)} L
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50/80 border border-emerald-100 p-2.5">
                  <div className="text-[10px] font-bold text-emerald-700">کیلوگرم اتیل (P9)</div>
                  <div className="text-xs font-black text-slate-900 mt-0.5 tabular-nums">
                    {fmtDec(result.azeotropeEthylKg, 2)} kg
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5">
                  <div className="text-[10px] font-bold text-slate-500">مولار اتیل (S9)</div>
                  <div className="text-xs font-black text-emerald-800 mt-0.5 tabular-nums">
                    {fmtInt(result.azeotropeEthylMolar)}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5">
                  <div className="text-[10px] font-bold text-slate-500">مولار آب (R9)</div>
                  <div className="text-xs font-black text-sky-800 mt-0.5 tabular-nums">
                    {fmtInt(result.azeotropeWaterMolar)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* کارت ۳: اسید استیک ورودی */}
          <div className="bg-white rounded-2xl border border-amber-200 shadow-sm overflow-hidden ai-glow-card ai-glow-card-amber flex flex-col">
            <div className="bg-gradient-to-l from-amber-500 to-orange-600 px-4 py-3 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
                  <FlaskConical className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="text-sm font-black">۳. اسید استیک ورودی</h4>
                  <p className="text-[10px] text-amber-100 font-mono">input!B12 , G12</p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15">
                دومرحله‌ای
              </span>
            </div>

            <div className="p-4 space-y-4 flex-1 flex flex-col justify-between">
              <div className="space-y-3">
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>تزریق اولیه — اسید ورودی (کیلوگرم)</span>
                    <span className="text-[10px] font-mono text-amber-700">
                      {fmtInt(inputs.initialAcidKg)} kg
                    </span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={inputs.initialAcidKg}
                    onChange={(e) => handleInputChange('initialAcidKg', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-base font-black text-slate-900 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none tabular-nums"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>حین تولید — اسید ورودی (G12)</span>
                    <span className="text-[10px] font-mono text-orange-700">
                      {fmtInt(inputs.duringProductionAcid)}
                    </span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={inputs.duringProductionAcid}
                    onChange={(e) => handleInputChange('duringProductionAcid', e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 focus:bg-white px-3.5 py-2.5 text-base font-black text-slate-900 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none tabular-nums"
                  />
                </label>

                <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2 text-[11px] text-amber-900 flex items-start gap-2 leading-relaxed">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                  <span>
                    دقیقاً مطابق فرمول اکسل، مقدار حین تولید مستقیم بر{' '}
                    <code className="font-mono font-bold">0.06005</code> تقسیم می‌شود (
                    <code className="font-mono">I12 = G12 / D99</code>).
                  </span>
                </div>
              </div>

              {/* خلاصه محاسبات اسید */}
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
                <div className="rounded-xl bg-amber-50/80 border border-amber-100 p-2.5">
                  <div className="text-[10px] font-bold text-amber-800">مولار اولیه (D12)</div>
                  <div className="text-xs font-black text-slate-900 mt-0.5 tabular-nums">
                    {fmtInt(result.initialAcidMolar)}
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50/80 border border-amber-100 p-2.5">
                  <div className="text-[10px] font-bold text-amber-800">مولار حین تولید (I12)</div>
                  <div className="text-xs font-black text-slate-900 mt-0.5 tabular-nums">
                    {fmtInt(result.duringAcidMolar)}
                  </div>
                </div>
                <div className="col-span-2 rounded-xl bg-slate-900 text-white p-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-300">
                    مجموع مولار اسید (M12 = D12 + I12)
                  </span>
                  <span className="text-sm font-black font-mono tabular-nums">
                    {fmtInt(result.totalAcidMolar)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          بخش نمودارهای تحلیلی (۲ نمودار ECharts)
         ================================================================= */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 ai-glow-card">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900">مقایسه استوکیومتری مولار</h3>
              <p className="text-[11px] text-slate-500">
                مقایسه مولار ورودی‌ها با اتیل اسمی و اتیل واقعی تولیدی
              </p>
            </div>
            <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
              mol (میلیون مول)
            </span>
          </div>
          <div className="h-72 w-full">
            <ReactECharts option={molarBarOption} style={{ height: '100%', width: '100%' }} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 ai-glow-card flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-sm font-black text-slate-900">
                ترکیب اجزای آیزوتروپ خروجی و توازن آب
              </h3>
              <p className="text-[11px] text-slate-500">
                سهم وزنی اتیل استات، آب و الکل همراه در محصول خروجی
              </p>
            </div>
            <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              درجه {inputs.azeotropeDegree}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center flex-1">
            <div className="sm:col-span-7 h-64">
              <ReactECharts option={azeotropePieOption} style={{ height: '100%', width: '100%' }} />
            </div>
            <div className="sm:col-span-5 space-y-2.5">
              <div
                className={`rounded-xl border p-3 ${
                  result.netWaterMolarOut >= 0
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-sky-50 border-sky-200'
                }`}
              >
                <div className="text-[10px] font-bold text-slate-600">
                  توازن مولار آب خروجی (I20)
                </div>
                <div className="text-xs font-mono text-slate-500 mt-0.5">R9 − N6</div>
                <div
                  className={`text-lg font-black mt-1 tabular-nums dir-ltr text-right ${
                    result.netWaterMolarOut >= 0 ? 'text-emerald-800' : 'text-sky-800'
                  }`}
                >
                  {fmtInt(result.netWaterMolarOut)}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-[10px] font-bold text-slate-600">
                  تقریب اتیل اسمی با ضریب ۰.۰۸۸ (S13)
                </div>
                <div className="text-sm font-black text-slate-900 mt-1 tabular-nums">
                  {fmtDec(result.nominalEthylApprox088, 2)}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-[10px] font-bold text-slate-600">
                  تقریب اتیل واقعی با ضریب ۰.۰۸۸ (S14)
                </div>
                <div className="text-sm font-black text-emerald-700 mt-1 tabular-nums">
                  {fmtDec(result.actualEthylApprox088, 2)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          بخش تب‌بندی‌شده: جدول تطبیق اکسل | مقایسه سناریوها | جداول مرجع
         ================================================================= */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-4 pt-3 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'audit' as const, label: 'جدول کامل محاسبات (تطبیق اکسل)', icon: Table2 },
              {
                id: 'compare' as const,
                label: `مقایسه سناریوها و اعداد مشابه (${EFFICIENCY_PRESETS.length + savedScenarios.length})`,
                icon: GitCompareArrows,
              },
              {
                id: 'reference' as const,
                label: 'جداول مرجع و فرمول‌ها (شیت database)',
                icon: BookOpen,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-t-xl border-b-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 border-amber-500 shadow-xs'
                      : 'text-slate-500 border-transparent hover:text-slate-800 hover:bg-white/60'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-amber-500' : ''}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 lg:p-5">
          {/* ---------------- تب ۱: جدول تطبیق کامل اکسل ---------------- */}
          {activeTab === 'audit' && (
            <div className="space-y-5">
              {/* جدول ردیف ۶ */}
              <div>
                <h4 className="text-xs font-black text-sky-800 mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-sky-500" />
                  <span>ردیف ۶ شیت input — محاسبات الکل واقعی ورودی</span>
                </h4>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-xs text-right border-collapse">
                    <thead className="bg-slate-900 text-slate-100">
                      <tr>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">ورودی (B6)</th>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">درجه (D6)</th>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">درصد الکل (E6)</th>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">درصد آب (F6)</th>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">الکل L (G6)</th>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">آب L (H6)</th>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">چگالی الکل (I6)</th>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">چگالی آب (J6)</th>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">کیلوگرم الکل (K6)</th>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">کیلوگرم آب (L6)</th>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">مولار الکل (M6)</th>
                        <th className="px-3 py-2.5 font-bold whitespace-nowrap">مولار آب (N6)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="bg-sky-50/40 font-bold text-slate-800 tabular-nums">
                        <td className="px-3 py-3">{fmtInt(inputs.alcoholInputLiters)}</td>
                        <td className="px-3 py-3">{inputs.alcoholDegree}</td>
                        <td className="px-3 py-3">{fmtPct(result.alcoholPercent, 2)}</td>
                        <td className="px-3 py-3">{fmtPct(result.alcoholWaterPercent, 2)}</td>
                        <td className="px-3 py-3">{fmtDec(result.pureAlcoholLiters, 2)}</td>
                        <td className="px-3 py-3">{fmtDec(result.alcoholWaterLiters, 2)}</td>
                        <td className="px-3 py-3">{inputs.alcoholDensity}</td>
                        <td className="px-3 py-3">{inputs.alcoholWaterDensity}</td>
                        <td className="px-3 py-3">{fmtDec(result.alcoholKg, 3)}</td>
                        <td className="px-3 py-3">{fmtDec(result.alcoholWaterKg, 2)}</td>
                        <td className="px-3 py-3 text-sky-800 font-black">
                          {fmtInt(result.alcoholMolar)}
                        </td>
                        <td className="px-3 py-3 text-cyan-800 font-black">
                          {fmtInt(result.alcoholWaterMolar)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* جدول ردیف ۹ */}
              <div>
                <h4 className="text-xs font-black text-emerald-800 mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>ردیف ۹ شیت input — محاسبات میزان آیزوتروپ خروجی</span>
                </h4>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-xs text-right border-collapse">
                    <thead className="bg-slate-900 text-slate-100">
                      <tr>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">آیزوتروپ (B9)</th>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">درجه (C9)</th>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">% الکل (E9)</th>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">% آب (F9)</th>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">% اتیل (G9)</th>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">الکل L (H9)</th>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">آب L (I9)</th>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">اتیل L (J9)</th>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">کیلوگرم الکل (N9)</th>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">کیلوگرم آب (O9)</th>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">کیلوگرم اتیل (P9)</th>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">مولار الکل (Q9)</th>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">مولار آب (R9)</th>
                        <th className="px-2.5 py-2.5 font-bold whitespace-nowrap">مولار اتیل (S9)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="bg-emerald-50/40 font-bold text-slate-800 tabular-nums">
                        <td className="px-2.5 py-3">{fmtInt(inputs.azeotropeOutputLiters)}</td>
                        <td className="px-2.5 py-3">{inputs.azeotropeDegree}</td>
                        <td className="px-2.5 py-3">{fmtPct(result.azeotropeAlcoholPercent, 3)}</td>
                        <td className="px-2.5 py-3">{fmtPct(result.azeotropeWaterPercent, 2)}</td>
                        <td className="px-2.5 py-3">{fmtPct(result.azeotropeEthylPercent, 3)}</td>
                        <td className="px-2.5 py-3">{fmtDec(result.azeotropeAlcoholLiters, 2)}</td>
                        <td className="px-2.5 py-3">{fmtDec(result.azeotropeWaterLiters, 2)}</td>
                        <td className="px-2.5 py-3">{fmtDec(result.azeotropeEthylLiters, 2)}</td>
                        <td className="px-2.5 py-3">{fmtDec(result.azeotropeAlcoholKg, 2)}</td>
                        <td className="px-2.5 py-3">{fmtDec(result.azeotropeWaterKg, 2)}</td>
                        <td className="px-2.5 py-3">{fmtDec(result.azeotropeEthylKg, 2)}</td>
                        <td className="px-2.5 py-3">{fmtInt(result.azeotropeAlcoholMolar)}</td>
                        <td className="px-2.5 py-3">{fmtInt(result.azeotropeWaterMolar)}</td>
                        <td className="px-2.5 py-3 text-emerald-800 font-black">
                          {fmtInt(result.azeotropeEthylMolar)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* جدول ردیف ۱۲ و جمع‌بندی نهایی */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-amber-200 overflow-hidden">
                  <div className="bg-amber-50 px-4 py-2.5 border-b border-amber-200 text-xs font-black text-amber-900">
                    ردیف ۱۲ — محاسبات اسید استیک ورودی
                  </div>
                  <table className="w-full text-xs text-right">
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      <tr>
                        <td className="px-4 py-2.5 font-bold text-slate-600">
                          اسید ورودی تزریق اولیه (B12)
                        </td>
                        <td className="px-4 py-2.5 font-black text-slate-900">
                          {fmtInt(inputs.initialAcidKg)} کیلوگرم
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-bold text-slate-600">
                          مولار اسید اولیه (D12 = B12 / 0.06005)
                        </td>
                        <td className="px-4 py-2.5 font-black text-amber-700">
                          {fmtInt(result.initialAcidMolar)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-bold text-slate-600">
                          اسید ورودی حین تولید (G12)
                        </td>
                        <td className="px-4 py-2.5 font-black text-slate-900">
                          {fmtInt(inputs.duringProductionAcid)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-bold text-slate-600">
                          مولار اسید حین تولید (I12 = G12 / 0.06005)
                        </td>
                        <td className="px-4 py-2.5 font-black text-amber-700">
                          {fmtInt(result.duringAcidMolar)}
                        </td>
                      </tr>
                      <tr className="bg-amber-50/60">
                        <td className="px-4 py-2.5 font-black text-amber-900">
                          مجموع مولار اسید (M12 = D12 + I12)
                        </td>
                        <td className="px-4 py-2.5 font-black text-amber-900">
                          {fmtInt(result.totalAcidMolar)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-slate-900 px-4 py-2.5 text-xs font-black text-white">
                    ردیف‌های ۱۵ تا ۲۱ — خلاصه استوکیومتری و بازده نهایی
                  </div>
                  <table className="w-full text-xs text-right">
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      <tr>
                        <td className="px-4 py-2 font-bold text-slate-600">
                          مجموع اسید (E15) / مجموع الکل (E16)
                        </td>
                        <td className="px-4 py-2 font-black text-slate-900">
                          {fmtInt(result.totalAcidSummary)} / {fmtInt(result.totalAlcoholSummary)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2 font-bold text-slate-600">
                          اتیل اسمی (E18) / مولار اسمی (G18)
                        </td>
                        <td className="px-4 py-2 font-black text-purple-800">
                          {fmtInt(result.nominalEthylAmount)} ({fmtInt(result.nominalEthylMolar)})
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2 font-bold text-slate-600">
                          اتیل واقعی (E19) / مولار واقعی (G19)
                        </td>
                        <td className="px-4 py-2 font-black text-emerald-800">
                          {fmtInt(result.actualEthylAmount)} ({fmtInt(result.actualEthylMolar)})
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2 font-bold text-slate-600">
                          نسبت مولی (H16) / توازن آب خروجی (I20)
                        </td>
                        <td className="px-4 py-2 font-black text-slate-900 dir-ltr text-right">
                          {fmtDec(result.alcoholToAcidMolarRatio, 4)} /{' '}
                          {fmtInt(result.netWaterMolarOut)}
                        </td>
                      </tr>
                      <tr className="bg-emerald-50">
                        <td className="px-4 py-2.5 font-black text-emerald-900">
                          میزان بازده محصول‌گیری (G21 = I19 / G18)
                        </td>
                        <td className="px-4 py-2.5 font-black text-emerald-700 text-sm">
                          {result.efficiencyPercent.toFixed(1)}% ({result.efficiencyPercent.toFixed(2)}%)
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ---------------- تب ۲: مقایسه سناریوها ---------------- */}
          {activeTab === 'compare' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <p>
                  ۵ سناریوی آماده (داده مرجع فایل اکسل + ۴ عدد مشابه) به همراه محاسبات ذخیره‌شده
                  توسط شما در مرورگر. برای تست هر ردیف روی «بارگذاری» کلیک کنید.
                </p>
                {savedScenarios.length > 0 && (
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-100 text-sky-800">
                    {savedScenarios.length} سناریوی سفارشی ذخیره شده در مرورگر
                  </span>
                )}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-right border-collapse">
                  <thead className="bg-slate-900 text-slate-100">
                    <tr>
                      <th className="px-3 py-3 font-bold">نام سناریو</th>
                      <th className="px-3 py-3 font-bold">الکل (L / °)</th>
                      <th className="px-3 py-3 font-bold">آیزوتروپ (L / °)</th>
                      <th className="px-3 py-3 font-bold">اسید اولیه / حین تولید</th>
                      <th className="px-3 py-3 font-bold">محدودکننده</th>
                      <th className="px-3 py-3 font-bold">اتیل اسمی / واقعی</th>
                      <th className="px-3 py-3 font-bold">راندمان (G21)</th>
                      <th className="px-3 py-3 font-bold text-center">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {presetSummaries.map(({ preset, res }) => {
                      const st = getEfficiencyStatus(res.efficiencyPercent);
                      const barColor =
                        st.tone === 'emerald'
                          ? 'bg-emerald-500'
                          : st.tone === 'amber'
                            ? 'bg-amber-500'
                            : 'bg-rose-500';
                      const textTone =
                        st.tone === 'emerald'
                          ? 'text-emerald-700'
                          : st.tone === 'amber'
                            ? 'text-amber-700'
                            : 'text-rose-700';

                      return (
                        <tr
                          key={preset.id}
                          className={`hover:bg-slate-50 transition-colors ${
                            activePresetId === preset.id ? 'bg-amber-50/50' : ''
                          }`}
                        >
                          <td className="px-3 py-3">
                            <div className="font-black text-slate-900">{preset.name}</div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              {preset.shortTag} • پیش‌فرض سیستم
                            </div>
                          </td>
                          <td className="px-3 py-3 font-bold text-slate-700">
                            {fmtInt(preset.inputs.alcoholInputLiters)} L ({preset.inputs.alcoholDegree}°)
                          </td>
                          <td className="px-3 py-3 font-bold text-slate-700">
                            {fmtInt(preset.inputs.azeotropeOutputLiters)} L (
                            {preset.inputs.azeotropeDegree}°)
                          </td>
                          <td className="px-3 py-3 font-bold text-slate-700">
                            {fmtInt(preset.inputs.initialAcidKg)} /{' '}
                            {fmtInt(preset.inputs.duringProductionAcid)}
                          </td>
                          <td className="px-3 py-3 font-bold text-amber-700">
                            {getLimitingReagentLabel(res.limitingReagent)}
                          </td>
                          <td className="px-3 py-3 font-bold text-slate-800">
                            {fmtInt(res.nominalEthylAmount)} /{' '}
                            <span className="text-emerald-700">{fmtInt(res.actualEthylAmount)}</span>
                          </td>
                          <td className="px-3 py-3 min-w-[140px]">
                            <div className="flex items-center justify-between mb-1">
                              <span className={`font-black ${textTone}`}>
                                {res.efficiencyPercent.toFixed(2)}%
                              </span>
                              <span className="text-[10px] text-slate-500">{st.label}</span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{ width: `${Math.min(100, res.efficiencyPercent)}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-3 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleApplyPreset(preset)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white transition-all cursor-pointer"
                            >
                              <span>بارگذاری</span>
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}

                    {savedScenarios.map((item) => {
                      const res = calculateProductionEfficiency(item.inputs);
                      const st = getEfficiencyStatus(res.efficiencyPercent);
                      const barColor =
                        st.tone === 'emerald'
                          ? 'bg-emerald-500'
                          : st.tone === 'amber'
                            ? 'bg-amber-500'
                            : 'bg-rose-500';
                      const textTone =
                        st.tone === 'emerald'
                          ? 'text-emerald-700'
                          : st.tone === 'amber'
                            ? 'text-amber-700'
                            : 'text-rose-700';

                      return (
                        <tr key={item.id} className="bg-sky-50/30 hover:bg-sky-50/70 transition-colors">
                          <td className="px-3 py-3">
                            <div className="font-black text-sky-900">{item.name}</div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              ذخیره‌شده توسط کاربر • {item.createdAt}
                            </div>
                          </td>
                          <td className="px-3 py-3 font-bold text-slate-700">
                            {fmtInt(item.inputs.alcoholInputLiters)} L ({item.inputs.alcoholDegree}°)
                          </td>
                          <td className="px-3 py-3 font-bold text-slate-700">
                            {fmtInt(item.inputs.azeotropeOutputLiters)} L (
                            {item.inputs.azeotropeDegree}°)
                          </td>
                          <td className="px-3 py-3 font-bold text-slate-700">
                            {fmtInt(item.inputs.initialAcidKg)} /{' '}
                            {fmtInt(item.inputs.duringProductionAcid)}
                          </td>
                          <td className="px-3 py-3 font-bold text-amber-700">
                            {getLimitingReagentLabel(res.limitingReagent)}
                          </td>
                          <td className="px-3 py-3 font-bold text-slate-800">
                            {fmtInt(res.nominalEthylAmount)} /{' '}
                            <span className="text-emerald-700">{fmtInt(res.actualEthylAmount)}</span>
                          </td>
                          <td className="px-3 py-3 min-w-[140px]">
                            <div className="flex items-center justify-between mb-1">
                              <span className={`font-black ${textTone}`}>
                                {res.efficiencyPercent.toFixed(2)}%
                              </span>
                              <span className="text-[10px] text-slate-500">{st.label}</span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{ width: `${Math.min(100, res.efficiencyPercent)}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleLoadSaved(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-sky-600 hover:bg-sky-500 text-white transition-all cursor-pointer"
                              >
                                <span>بارگذاری</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSaved(item.id)}
                                title="حذف سناریو"
                                className="p-1.5 rounded-lg bg-rose-100 hover:bg-rose-500 text-rose-700 hover:text-white transition-all cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ---------------- تب ۳: جداول مرجع و فرمول‌ها ---------------- */}
          {activeTab === 'reference' && (
            <div className="space-y-5">
              {/* جرم‌های مولی و فرمول‌ها */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-slate-900 px-4 py-2.5 text-xs font-black text-white">
                    جرم‌های مولی (۱ مول) — شیت database ردیف‌های ۹۹ تا ۱۰۲
                  </div>
                  <table className="w-full text-xs text-right tabular-nums">
                    <thead className="bg-slate-100 text-slate-700">
                      <tr>
                        <th className="px-4 py-2">ماده شیمیایی</th>
                        <th className="px-4 py-2">گرم/مول</th>
                        <th className="px-4 py-2">کیلوگرم/مول (فرمول)</th>
                        <th className="px-4 py-2">سلول اکسل</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-bold">
                      <tr>
                        <td className="px-4 py-2">اسید استیک</td>
                        <td className="px-4 py-2">{MOLAR_MASS_GRAMS.aceticAcid}</td>
                        <td className="px-4 py-2 font-mono">{MOLAR_MASS_KG.aceticAcid}</td>
                        <td className="px-4 py-2 font-mono text-slate-500">D99</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2">اتانول</td>
                        <td className="px-4 py-2">{MOLAR_MASS_GRAMS.ethanol}</td>
                        <td className="px-4 py-2 font-mono">{MOLAR_MASS_KG.ethanol}</td>
                        <td className="px-4 py-2 font-mono text-slate-500">D100</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2">اتیل استات</td>
                        <td className="px-4 py-2">{MOLAR_MASS_GRAMS.ethylAcetate}</td>
                        <td className="px-4 py-2 font-mono">{MOLAR_MASS_KG.ethylAcetate}</td>
                        <td className="px-4 py-2 font-mono text-slate-500">D101</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2">آب</td>
                        <td className="px-4 py-2">{MOLAR_MASS_GRAMS.water}</td>
                        <td className="px-4 py-2 font-mono">{MOLAR_MASS_KG.water}</td>
                        <td className="px-4 py-2 font-mono text-slate-500">D102</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-2 text-xs text-slate-800">
                  <h4 className="font-black text-amber-900 mb-2">
                    خلاصه دقیق فرمول‌های پیاده‌سازی‌شده:
                  </h4>
                  <ul className="space-y-1.5 font-mono text-[11px] dir-ltr text-left text-slate-700">
                    <li>G6 = B6 * E6 &nbsp;|&nbsp; H6 = B6 * F6</li>
                    <li>K6 = G6 * I6 &nbsp;|&nbsp; L6 = H6 * J6</li>
                    <li>M6 = K6 / 0.04607 &nbsp;|&nbsp; N6 = L6 / 0.01802</li>
                    <li>H9 = B9 * E9 &nbsp;|&nbsp; I9 = B9 * F9 &nbsp;|&nbsp; J9 = B9 * G9</li>
                    <li>N9 = H9 * K9 &nbsp;|&nbsp; O9 = I9 * L9 &nbsp;|&nbsp; P9 = J9 * M9</li>
                    <li>Q9 = N9 / 0.04607 &nbsp;|&nbsp; R9 = O9 / 0.01802 &nbsp;|&nbsp; S9 = P9 / 0.08811</li>
                    <li>D12 = B12 / 0.06005 &nbsp;|&nbsp; I12 = G12 / 0.06005 &nbsp;|&nbsp; M12 = D12 + I12</li>
                    <li>G18 = MIN(I17, I18) &nbsp;|&nbsp; G19 = I19 = S9 &nbsp;|&nbsp; I20 = R9 - N6</li>
                    <li>S13 = G18 * {APPROX_ETHYL_FACTOR} &nbsp;|&nbsp; S14 = I19 * {APPROX_ETHYL_FACTOR}</li>
                    <li className="font-black text-emerald-800">
                      G21 (Efficiency) = I19 / G18
                    </li>
                  </ul>
                </div>
              </div>

              {/* فیلتر جستجوی درجه */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600">
                  جستجو بر اساس درجه در جدول ۱ (الکل) و جدول ۳ (آیزوتروپ):
                </span>
                <div className="relative w-52">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={refSearch}
                    onChange={(e) => setRefSearch(e.target.value)}
                    placeholder="مثلاً: 85 یا 94..."
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 pr-8 pl-3 py-1.5 text-xs focus:bg-white focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* جدول ۱ */}
                <div className="rounded-xl border border-sky-200 overflow-hidden">
                  <div className="bg-sky-700 px-4 py-2 text-xs font-black text-white">
                    جدول ۱ — درجه الکل ({filteredAlcoholTable.length} ردیف)
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    <table className="w-full text-xs text-right tabular-nums">
                      <thead className="bg-sky-50 text-sky-900 sticky top-0">
                        <tr>
                          <th className="px-4 py-2">درجه الکل</th>
                          <th className="px-4 py-2">درصد وزنی الکل</th>
                          <th className="px-4 py-2">درصد وزنی آب</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredAlcoholTable.map((row) => (
                          <tr
                            key={row.degree}
                            className={
                              row.degree === inputs.alcoholDegree
                                ? 'bg-sky-100 font-black text-sky-950'
                                : 'hover:bg-slate-50'
                            }
                          >
                            <td className="px-4 py-1.5">{row.degree}</td>
                            <td className="px-4 py-1.5">{(row.alcoholPercent * 100).toFixed(1)}%</td>
                            <td className="px-4 py-1.5">{(row.waterPercent * 100).toFixed(1)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* جدول ۳ */}
                <div className="rounded-xl border border-emerald-200 overflow-hidden">
                  <div className="bg-emerald-700 px-4 py-2 text-xs font-black text-white">
                    جدول ۳ — درجه آیزوتروپ / اتیل استات ({filteredAzeotropeTable.length} ردیف)
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    <table className="w-full text-xs text-right tabular-nums">
                      <thead className="bg-emerald-50 text-emerald-900 sticky top-0">
                        <tr>
                          <th className="px-3 py-2">درجه</th>
                          <th className="px-3 py-2">اتیل استات</th>
                          <th className="px-3 py-2">الکل</th>
                          <th className="px-3 py-2">آب</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredAzeotropeTable.map((row) => (
                          <tr
                            key={row.degree}
                            className={
                              row.degree === inputs.azeotropeDegree
                                ? 'bg-emerald-100 font-black text-emerald-950'
                                : 'hover:bg-slate-50'
                            }
                          >
                            <td className="px-3 py-1.5">{row.degree}</td>
                            <td className="px-3 py-1.5 font-mono">
                              {(row.ethylAcetatePercent * 100).toFixed(4)}%
                            </td>
                            <td className="px-3 py-1.5 font-mono">
                              {(row.alcoholPercent * 100).toFixed(4)}%
                            </td>
                            <td className="px-3 py-1.5 font-mono">
                              {(row.waterPercent * 100).toFixed(4)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
