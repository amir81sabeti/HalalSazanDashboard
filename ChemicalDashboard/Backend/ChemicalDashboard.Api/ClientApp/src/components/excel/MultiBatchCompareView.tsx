import React, { useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  GitCompare,
  Loader2,
  Trophy,
  X,
  BarChart3,
  TrendingUp,
  ShieldCheck,
  Clock,
  Layers,
  Database,
  Factory,
  AlertCircle,
} from 'lucide-react';
import type {
  TahmasbiSummaryData,
  MonthlyProductionItem,
  QualityStabilityBracket,
  MassBalanceItem,
} from '@/services/data/excelReportData';
import type {
  BreakdownReportResponse,
  CompareBatchDescriptor,
  ExcelTabKey,
  RawLogsPagedResponse,
} from '@/services/queries/useExcelReportData';

const COMPARE_COLORS = [
  '#f59e0b', // amber
  '#06b6d4', // cyan
  '#ec4899', // pink
  '#10b981', // emerald
  '#8b5cf6', // violet
  '#f97316', // orange
];

interface MultiBatchCompareViewProps {
  activeTab: ExcelTabKey;
  compareBatches: CompareBatchDescriptor[];
  availableBatches: CompareBatchDescriptor[];
  dataByBatchId: Map<number, any>;
  isLoading: boolean;
  isFetching: boolean;
  onToggleBatch: (batchNum: number) => void;
  onExitCompare: () => void;
}

const fmt = (n: number | undefined, decimals = 0) =>
  Number(n || 0).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

export const MultiBatchCompareView: React.FC<MultiBatchCompareViewProps> = ({
  activeTab,
  compareBatches,
  availableBatches,
  dataByBatchId,
  isLoading,
  isFetching,
  onToggleBatch,
  onExitCompare,
}) => {
  const [selectedRawBatchId, setSelectedRawBatchId] = useState<number | null>(null);

  const coloredBatches = useMemo(
    () =>
      compareBatches.slice(0, 6).map((b, idx) => ({
        ...b,
        color: COMPARE_COLORS[idx % COMPARE_COLORS.length],
        label: `بچ ${b.batchNumber}`,
      })),
    [compareBatches]
  );

  // اگر کمتر از ۲ بچ انتخاب شده باشد، راهنمای انتخاب سریع نمایش داده می‌شود
  if (coloredBatches.length < 2) {
    return (
      <div className="bg-slate-900/95 border border-indigo-500/40 rounded-2xl p-6 shadow-2xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 flex items-center justify-center">
              <GitCompare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-white">حالت مقایسه چند بچ فعال است</h2>
              <p className="text-xs text-slate-400">
                برای مقایسه دقیق در کنار هم (Side-by-Side)، حداقل ۲ بچ (تا حداکثر ۶ بچ) را انتخاب کنید.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onExitCompare}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>بازگشت به حالت عادی</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            از لیست زیر یا اسلایسر بالای صفحه روی حداقل ۲ بچ کلیک کنید تا تمام شاخص‌ها و نمودارهای شیت فعال به صورت مقایسه‌ای نمایش داده شوند:
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2 max-h-56 overflow-y-auto">
          {availableBatches.map((b) => {
            const isSel = compareBatches.some((c) => c.batchNumber === b.batchNumber);
            return (
              <button
                key={b.batchId}
                type="button"
                onClick={() => onToggleBatch(b.batchNumber)}
                className={`py-2 px-2.5 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer ${
                  isSel
                    ? 'bg-indigo-500 text-white border-indigo-300 shadow-md shadow-indigo-500/30'
                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-indigo-500/50'
                }`}
              >
                بچ {b.batchNumber}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* نوار هدر حالت مقایسه */}
      <div className="bg-gradient-to-r from-indigo-950/90 via-slate-900 to-slate-950 border border-indigo-500/40 rounded-2xl p-4 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 flex items-center justify-center shrink-0">
            <GitCompare className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm lg:text-base font-black text-white">
                مقایسه همزمان {coloredBatches.length} بچ در کنار هم
              </h2>
              {isFetching && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-bold">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  در حال بروزرسانی...
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              این نما صرفاً برای مقایسه بصری است و هیچ تغییری روی دیتای خروجی اکسل/ورد شما ایجاد نمی‌کند.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {coloredBatches.map((b) => (
            <span
              key={b.batchId}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/90 border text-xs font-mono font-bold text-white"
              style={{ borderColor: `${b.color}80` }}
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: b.color }} />
              <span>{b.label}</span>
              <button
                type="button"
                onClick={() => onToggleBatch(b.batchNumber)}
                className="text-slate-400 hover:text-rose-400 cursor-pointer"
                title="حذف از مقایسه"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={onExitCompare}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-500/40 text-xs font-bold transition-all cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>خروج از مقایسه</span>
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          <span className="text-xs font-bold text-slate-300">
            در حال واکشی موازی داده‌های {coloredBatches.length} بچ از SQL Server...
          </span>
        </div>
      ) : (
        <>
          {/* تب ۱ و ۵: مقایسه کامل شاخص‌های طهماسبی و راندمان‌ها */}
          {(activeTab === 'tahmasbi' || activeTab === 'reactors') && (
            <TahmasbiCompareSection
              coloredBatches={coloredBatches}
              dataByBatchId={dataByBatchId}
              isReactorTab={activeTab === 'reactors'}
            />
          )}

          {/* تب ۲: مقایسه روند تولید روزانه و تجمعی */}
          {activeTab === 'monthly' && (
            <MonthlyCompareSection coloredBatches={coloredBatches} dataByBatchId={dataByBatchId} />
          )}

          {/* تب ۳: مقایسه پایداری کیفی در ۵ بازه */}
          {activeTab === 'stability' && (
            <StabilityCompareSection coloredBatches={coloredBatches} dataByBatchId={dataByBatchId} />
          )}

          {/* تب ۴: مقایسه توقفات و قابلیت اطمینان */}
          {activeTab === 'breakdown' && (
            <BreakdownCompareSection coloredBatches={coloredBatches} dataByBatchId={dataByBatchId} />
          )}

          {/* تب ۶: مقایسه موازنه جرم */}
          {activeTab === 'massBalance' && (
            <MassBalanceCompareSection coloredBatches={coloredBatches} dataByBatchId={dataByBatchId} />
          )}

          {/* تب ۷: مقایسه پایگاه داده لاگ‌های خام */}
          {activeTab === 'rawDatabase' && (
            <RawLogsCompareSection
              coloredBatches={coloredBatches}
              dataByBatchId={dataByBatchId}
              selectedBatchId={selectedRawBatchId ?? coloredBatches[0].batchId}
              onSelectBatchId={setSelectedRawBatchId}
            />
          )}
        </>
      )}
    </div>
  );
};

/* ============================================================================
 * بخش ۱: مقایسه شیت Tahmasbi Report (و مقایسه بچ‌ها در تب رآکتورها)
 * ========================================================================== */
const TahmasbiCompareSection: React.FC<{
  coloredBatches: (CompareBatchDescriptor & { color: string; label: string })[];
  dataByBatchId: Map<number, TahmasbiSummaryData>;
  isReactorTab: boolean;
}> = ({ coloredBatches, dataByBatchId, isReactorTab }) => {
  const rows: {
    title: string;
    unit: string;
    decimals: number;
    higherIsBetter?: boolean;
    getVal: (d: TahmasbiSummaryData) => number;
  }[] = [
    { title: 'میزان الکل ورودی', unit: 'لیتر', decimals: 0, getVal: (d) => d.inputAlcoholLiter },
    { title: 'میانگین درجه الکل ورودی', unit: '°', decimals: 2, higherIsBetter: true, getVal: (d) => d.avgAlcoholDegree },
    { title: 'میزان اسید ورودی', unit: 'کیلوگرم', decimals: 0, getVal: (d) => d.inputAcidLiter },
    { title: 'میزان آیزوتروپ خروجی (محصول)', unit: 'لیتر', decimals: 0, higherIsBetter: true, getVal: (d) => d.outputAzeotropeLiter },
    { title: 'میانگین درجه آیزوتروپ خروجی', unit: '°', decimals: 2, higherIsBetter: true, getVal: (d) => d.avgAzeotropeDegree },
    { title: 'میزان آب خارج‌شده', unit: 'لیتر', decimals: 0, getVal: (d) => d.outputWaterLiter },
    { title: 'ساعت تزریق الکل', unit: 'ساعت', decimals: 2, getVal: (d) => d.alcoholInjectHours },
    { title: 'ساعت محصول‌گیری', unit: 'ساعت', decimals: 2, getVal: (d) => d.productHours },
    { title: 'ساعت آبگیری', unit: 'ساعت', decimals: 2, getVal: (d) => d.waterDrainHours },
    { title: 'ساعت تولید خالص', unit: 'ساعت', decimals: 2, higherIsBetter: true, getVal: (d) => d.netProductionHours },
    { title: 'ساعت توقف', unit: 'ساعت', decimals: 2, higherIsBetter: false, getVal: (d) => d.stopHours },
    { title: 'راندمان محصول', unit: '%', decimals: 2, higherIsBetter: true, getVal: (d) => d.productEfficiency },
    { title: 'راندمان آب', unit: '%', decimals: 2, higherIsBetter: true, getVal: (d) => d.waterEfficiency },
    { title: 'راندمان تولید', unit: '%', decimals: 2, higherIsBetter: true, getVal: (d) => d.productionEfficiency },
  ];

  const volumeChartOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.96)',
        borderColor: '#334155',
        textStyle: { color: '#fff', fontSize: 12 },
      },
      legend: { textStyle: { color: '#cbd5e1', fontSize: 11 }, top: 0 },
      grid: { left: '3%', right: '3%', bottom: '6%', top: '16%', containLabel: true },
      xAxis: {
        type: 'category',
        data: ['الکل ورودی', 'اسید ورودی', 'آیزوتروپ خروجی', 'آب خروجی'],
        axisLabel: { color: '#cbd5e1', fontSize: 11 },
        axisLine: { lineStyle: { color: '#334155' } },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: '#94a3b8' },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
      },
      series: coloredBatches.map((b) => {
        const d = dataByBatchId.get(b.batchId);
        return {
          name: b.label,
          type: 'bar',
          itemStyle: { color: b.color, borderRadius: [5, 5, 0, 0] },
          data: [
            d?.inputAlcoholLiter ?? 0,
            d?.inputAcidLiter ?? 0,
            d?.outputAzeotropeLiter ?? 0,
            d?.outputWaterLiter ?? 0,
          ],
        };
      }),
    }),
    [coloredBatches, dataByBatchId]
  );

  const efficiencyChartOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.96)',
        borderColor: '#334155',
        textStyle: { color: '#fff', fontSize: 12 },
      },
      legend: { textStyle: { color: '#cbd5e1', fontSize: 11 }, top: 0 },
      grid: { left: '3%', right: '3%', bottom: '6%', top: '16%', containLabel: true },
      xAxis: {
        type: 'category',
        data: ['راندمان محصول (%)', 'راندمان آب (%)', 'راندمان تولید (%)', 'درجه آیزوتروپ (°)'],
        axisLabel: { color: '#cbd5e1', fontSize: 11 },
        axisLine: { lineStyle: { color: '#334155' } },
      },
      yAxis: {
        type: 'value',
        max: 110,
        axisLabel: { color: '#94a3b8', formatter: '{value}%' },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
      },
      series: coloredBatches.map((b) => {
        const d = dataByBatchId.get(b.batchId);
        return {
          name: b.label,
          type: 'bar',
          itemStyle: { color: b.color, borderRadius: [5, 5, 0, 0] },
          data: [
            Number((d?.productEfficiency ?? 0).toFixed(2)),
            Number((d?.waterEfficiency ?? 0).toFixed(2)),
            Number((d?.productionEfficiency ?? 0).toFixed(2)),
            Number((d?.avgAzeotropeDegree ?? 0).toFixed(2)),
          ],
        };
      }),
    }),
    [coloredBatches, dataByBatchId]
  );

  return (
    <div className="space-y-5">
      {/* دو نمودار مقایسه‌ای در کنار هم */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <h3 className="text-sm font-black text-white mb-3 flex items-center gap-2">
            {isReactorTab ? <Factory className="w-4 h-4 text-purple-400" /> : <BarChart3 className="w-4 h-4 text-amber-400" />}
            <span>مقایسه حجم ورودی و خروجی بچ‌ها (لیتر / کیلوگرم)</span>
          </h3>
          <ReactECharts option={volumeChartOption} style={{ height: 300 }} notMerge />
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <h3 className="text-sm font-black text-white mb-3 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-emerald-400" />
            <span>مقایسه راندمان‌ها و کیفیت خروجی (%)</span>
          </h3>
          <ReactECharts option={efficiencyChartOption} style={{ height: 300 }} notMerge />
        </div>
      </div>

      {/* جدول جامع مقایسه عددی تمام شاخص‌ها */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl overflow-x-auto">
        <h3 className="text-sm font-black text-white mb-4 flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-amber-400" />
          <span>جدول مقایسه جامع شاخص‌های خلاصه وضعیت و راندمان (Tahmasbi Report)</span>
        </h3>
        <table className="w-full text-right text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-3 px-3 font-bold">شاخص فرآیندی</th>
              {coloredBatches.map((b) => (
                <th key={b.batchId} className="py-3 px-3 text-center font-mono font-black">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border"
                    style={{ borderColor: `${b.color}70`, color: b.color }}
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: b.color }} />
                    {b.label}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const vals = coloredBatches.map((b) => {
                const d = dataByBatchId.get(b.batchId);
                return d ? row.getVal(d) : 0;
              });
              const bestVal =
                row.higherIsBetter === true
                  ? Math.max(...vals)
                  : row.higherIsBetter === false
                  ? Math.min(...vals)
                  : null;

              return (
                <tr key={row.title} className="border-b border-slate-800/60 hover:bg-slate-800/30 transition-colors">
                  <td className="py-2.5 px-3 font-bold text-slate-200">
                    {row.title} <span className="text-[10px] text-slate-500">({row.unit})</span>
                  </td>
                  {coloredBatches.map((b, idx) => {
                    const v = vals[idx];
                    const isBest = bestVal !== null && v === bestVal && vals.some((x) => x !== v);
                    return (
                      <td key={b.batchId} className="py-2.5 px-3 text-center font-mono font-bold">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg ${
                            isBest
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'text-slate-100'
                          }`}
                        >
                          {isBest && <Trophy className="w-3 h-3 text-emerald-400" />}
                          {fmt(v, row.decimals)}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ============================================================================
 * بخش ۲: مقایسه شیت روند تولید در ماه
 * ========================================================================== */
const MonthlyCompareSection: React.FC<{
  coloredBatches: (CompareBatchDescriptor & { color: string; label: string })[];
  dataByBatchId: Map<number, MonthlyProductionItem[]>;
}> = ({ coloredBatches, dataByBatchId }) => {
  const maxDays = useMemo(() => {
    let m = 0;
    coloredBatches.forEach((b) => {
      const len = dataByBatchId.get(b.batchId)?.length ?? 0;
      if (len > m) m = len;
    });
    return Math.max(m, 1);
  }, [coloredBatches, dataByBatchId]);

  const option = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.96)',
        borderColor: '#334155',
        textStyle: { color: '#fff', fontSize: 12 },
      },
      legend: { textStyle: { color: '#cbd5e1', fontSize: 11 }, top: 0 },
      grid: { left: '3%', right: '3%', bottom: '6%', top: '16%', containLabel: true },
      xAxis: {
        type: 'category',
        data: Array.from({ length: maxDays }, (_, i) => `روز ${i + 1} بچ`),
        axisLabel: { color: '#cbd5e1', fontSize: 11 },
        axisLine: { lineStyle: { color: '#334155' } },
      },
      yAxis: {
        type: 'value',
        name: 'تولید روزانه (لیتر)',
        nameTextStyle: { color: '#94a3b8' },
        axisLabel: { color: '#94a3b8' },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
      },
      series: coloredBatches.map((b) => {
        const items = dataByBatchId.get(b.batchId) ?? [];
        return {
          name: b.label,
          type: 'line',
          smooth: true,
          symbolSize: 8,
          itemStyle: { color: b.color },
          lineStyle: { width: 3, color: b.color },
          data: Array.from({ length: maxDays }, (_, i) => items[i]?.amount ?? null),
        };
      }),
    }),
    [coloredBatches, dataByBatchId, maxDays]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {coloredBatches.map((b) => {
          const items = dataByBatchId.get(b.batchId) ?? [];
          const total = items.reduce((s, x) => s + (x.amount || 0), 0);
          return (
            <div
              key={b.batchId}
              className="bg-slate-900/90 border rounded-2xl p-4 shadow-lg"
              style={{ borderColor: `${b.color}55` }}
            >
              <div className="text-xs font-mono font-black" style={{ color: b.color }}>
                {b.label}
              </div>
              <div className="text-xl font-black font-mono text-white mt-1">{fmt(total, 0)}</div>
              <div className="text-[10px] text-slate-400 mt-1">
                لیتر کل در {items.length} روز تولید
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <h3 className="text-sm font-black text-white mb-3 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-cyan-400" />
          <span>مقایسه روند تولید روزانه بچ‌ها (هم‌تراز شده از روز اول هر بچ)</span>
        </h3>
        <ReactECharts option={option} style={{ height: 360 }} notMerge />
      </div>
    </div>
  );
};

/* ============================================================================
 * بخش ۳: مقایسه پایداری کیفی سیستم
 * ========================================================================== */
const StabilityCompareSection: React.FC<{
  coloredBatches: (CompareBatchDescriptor & { color: string; label: string })[];
  dataByBatchId: Map<number, QualityStabilityBracket[]>;
}> = ({ coloredBatches, dataByBatchId }) => {
  const firstList = dataByBatchId.get(coloredBatches[0].batchId) ?? [];
  const bracketNames = firstList.map((x) => x.rangeName);

  const option = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.96)',
        borderColor: '#334155',
        textStyle: { color: '#fff', fontSize: 12 },
      },
      legend: { textStyle: { color: '#cbd5e1', fontSize: 11 }, top: 0 },
      grid: { left: '3%', right: '3%', bottom: '8%', top: '16%', containLabel: true },
      xAxis: {
        type: 'category',
        data: bracketNames,
        axisLabel: { color: '#cbd5e1', fontSize: 11 },
        axisLine: { lineStyle: { color: '#334155' } },
      },
      yAxis: {
        type: 'value',
        name: 'سهم حجم (%)',
        max: 100,
        nameTextStyle: { color: '#94a3b8' },
        axisLabel: { color: '#94a3b8', formatter: '{value}%' },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
      },
      series: coloredBatches.map((b) => {
        const list = dataByBatchId.get(b.batchId) ?? [];
        return {
          name: b.label,
          type: 'bar',
          itemStyle: { color: b.color, borderRadius: [5, 5, 0, 0] },
          data: bracketNames.map((_, idx) => list[idx]?.volumePercent ?? 0),
        };
      }),
    }),
    [coloredBatches, dataByBatchId, bracketNames]
  );

  return (
    <div className="space-y-5">
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <h3 className="text-sm font-black text-white mb-3 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>مقایسه درصد حجم تولید در ۵ بازه کیفی بین بچ‌ها</span>
        </h3>
        <ReactECharts option={option} style={{ height: 340 }} notMerge />
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl overflow-x-auto">
        <table className="w-full text-right text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-3 px-3 font-bold">بازه کیفی</th>
              {coloredBatches.map((b) => (
                <th key={b.batchId} className="py-3 px-3 text-center font-mono font-black" style={{ color: b.color }}>
                  {b.label} (حجم / سهم٪)
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bracketNames.map((name, idx) => (
              <tr key={name} className="border-b border-slate-800/60 hover:bg-slate-800/30">
                <td className="py-2.5 px-3 font-bold text-slate-200">{name}</td>
                {coloredBatches.map((b) => {
                  const item = (dataByBatchId.get(b.batchId) ?? [])[idx];
                  return (
                    <td key={b.batchId} className="py-2.5 px-3 text-center font-mono">
                      <span className="font-bold text-white">{fmt(item?.volumeLiter, 0)} L</span>
                      <span className="text-slate-400 mr-1.5">({fmt(item?.volumePercent, 1)}%)</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ============================================================================
 * بخش ۴: مقایسه توقفات و قابلیت اطمینان
 * ========================================================================== */
const BreakdownCompareSection: React.FC<{
  coloredBatches: (CompareBatchDescriptor & { color: string; label: string })[];
  dataByBatchId: Map<number, BreakdownReportResponse>;
}> = ({ coloredBatches, dataByBatchId }) => {
  const option = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.96)',
        borderColor: '#334155',
        textStyle: { color: '#fff', fontSize: 12 },
      },
      legend: { textStyle: { color: '#cbd5e1', fontSize: 11 }, top: 0 },
      grid: { left: '3%', right: '3%', bottom: '6%', top: '16%', containLabel: true },
      xAxis: {
        type: 'category',
        data: ['ساعات تولید خالص', 'کل ساعات توقف', 'توقف حین فرآیند', 'توقف آماده‌باش'],
        axisLabel: { color: '#cbd5e1', fontSize: 11 },
        axisLine: { lineStyle: { color: '#334155' } },
      },
      yAxis: {
        type: 'value',
        name: 'ساعت',
        nameTextStyle: { color: '#94a3b8' },
        axisLabel: { color: '#94a3b8' },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
      },
      series: coloredBatches.map((b) => {
        const d = dataByBatchId.get(b.batchId);
        return {
          name: b.label,
          type: 'bar',
          itemStyle: { color: b.color, borderRadius: [5, 5, 0, 0] },
          data: [
            d?.productionHours ?? 0,
            d?.totalStopHours ?? 0,
            d?.inProcessStopHours ?? 0,
            d?.standbyStopHours ?? 0,
          ],
        };
      }),
    }),
    [coloredBatches, dataByBatchId]
  );

  return (
    <div className="space-y-5">
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <h3 className="text-sm font-black text-white mb-3 flex items-center gap-2">
          <Clock className="w-4 h-4 text-rose-400" />
          <span>مقایسه ساعات تولید و توقفات بچ‌ها</span>
        </h3>
        <ReactECharts option={option} style={{ height: 320 }} notMerge />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {coloredBatches.map((b) => {
          const d = dataByBatchId.get(b.batchId);
          const totalHrs = (d?.productionHours ?? 0) + (d?.totalStopHours ?? 0);
          const avail = totalHrs > 0 ? ((d?.productionHours ?? 0) * 100) / totalHrs : 0;
          return (
            <div
              key={b.batchId}
              className="bg-slate-900/90 border rounded-2xl p-4 space-y-3"
              style={{ borderColor: `${b.color}55` }}
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="font-mono font-black text-sm" style={{ color: b.color }}>
                  {b.label}
                </span>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300">
                  دسترس‌پذیری: {fmt(avail, 1)}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-950/80 p-2.5 rounded-xl">
                  <div className="text-slate-400 text-[10px]">تولید خالص</div>
                  <div className="font-mono font-black text-emerald-300 mt-0.5">{fmt(d?.productionHours, 2)} h</div>
                </div>
                <div className="bg-slate-950/80 p-2.5 rounded-xl">
                  <div className="text-slate-400 text-[10px]">کل توقف</div>
                  <div className="font-mono font-black text-rose-300 mt-0.5">{fmt(d?.totalStopHours, 2)} h</div>
                </div>
              </div>
              {d?.stopReasons && d.stopReasons.length > 0 && (
                <div className="space-y-1 pt-1">
                  <div className="text-[10px] font-bold text-slate-400">عمده علل توقف:</div>
                  {d.stopReasons.slice(0, 3).map((r) => (
                    <div key={r.reason} className="flex justify-between text-[11px] text-slate-300">
                      <span className="truncate">{r.reason}</span>
                      <span className="font-mono text-rose-300 shrink-0">{fmt(r.hours, 1)} h</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
 * بخش ۵: مقایسه موازنه جرم و بازده شیمیایی
 * ========================================================================== */
const MassBalanceCompareSection: React.FC<{
  coloredBatches: (CompareBatchDescriptor & { color: string; label: string })[];
  dataByBatchId: Map<number, MassBalanceItem[]>;
}> = ({ coloredBatches, dataByBatchId }) => {
  const components = (dataByBatchId.get(coloredBatches[0].batchId) ?? []).map((x) => x.component);

  const option = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.96)',
        borderColor: '#334155',
        textStyle: { color: '#fff', fontSize: 12 },
      },
      legend: { textStyle: { color: '#cbd5e1', fontSize: 11 }, top: 0 },
      grid: { left: '3%', right: '3%', bottom: '8%', top: '16%', containLabel: true },
      xAxis: {
        type: 'category',
        data: components,
        axisLabel: { color: '#cbd5e1', fontSize: 11 },
        axisLine: { lineStyle: { color: '#334155' } },
      },
      yAxis: {
        type: 'value',
        name: 'لیتر / کیلوگرم',
        nameTextStyle: { color: '#94a3b8' },
        axisLabel: { color: '#94a3b8' },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
      },
      series: coloredBatches.map((b) => {
        const list = dataByBatchId.get(b.batchId) ?? [];
        return {
          name: b.label,
          type: 'bar',
          itemStyle: { color: b.color, borderRadius: [5, 5, 0, 0] },
          data: components.map((_, idx) => list[idx]?.outputLiter || list[idx]?.inputLiter || 0),
        };
      }),
    }),
    [coloredBatches, dataByBatchId, components]
  );

  return (
    <div className="space-y-5">
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <h3 className="text-sm font-black text-white mb-3 flex items-center gap-2">
          <Layers className="w-4 h-4 text-pink-400" />
          <span>مقایسه موازنه جرمی اجزای شیمیایی بین بچ‌ها</span>
        </h3>
        <ReactECharts option={option} style={{ height: 320 }} notMerge />
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl overflow-x-auto">
        <table className="w-full text-right text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-3 px-3 font-bold">جزء شیمیایی</th>
              {coloredBatches.map((b) => (
                <th key={b.batchId} className="py-3 px-3 text-center font-mono font-black" style={{ color: b.color }}>
                  {b.label} (ورودی / خروجی / انحراف)
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {components.map((comp, idx) => (
              <tr key={comp} className="border-b border-slate-800/60 hover:bg-slate-800/30">
                <td className="py-2.5 px-3 font-bold text-slate-200">{comp}</td>
                {coloredBatches.map((b) => {
                  const item = (dataByBatchId.get(b.batchId) ?? [])[idx];
                  return (
                    <td key={b.batchId} className="py-2.5 px-3 text-center font-mono text-[11px]">
                      <span className="text-cyan-300">{fmt(item?.inputLiter, 0)}</span>
                      <span className="text-slate-600 mx-1">/</span>
                      <span className="text-emerald-300 font-bold">{fmt(item?.outputLiter, 0)}</span>
                      <span className="text-slate-600 mx-1">/</span>
                      <span className="text-amber-300">{fmt(item?.deviationLiter, 0)}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ============================================================================
 * بخش ۶: مقایسه لاگ‌های خام پایگاه داده
 * ========================================================================== */
const RawLogsCompareSection: React.FC<{
  coloredBatches: (CompareBatchDescriptor & { color: string; label: string })[];
  dataByBatchId: Map<number, RawLogsPagedResponse>;
  selectedBatchId: number;
  onSelectBatchId: (id: number) => void;
}> = ({ coloredBatches, dataByBatchId, selectedBatchId, onSelectBatchId }) => {
  const activeBatch = coloredBatches.find((b) => b.batchId === selectedBatchId) ?? coloredBatches[0];
  const activeData = dataByBatchId.get(activeBatch.batchId);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {coloredBatches.map((b) => {
          const d = dataByBatchId.get(b.batchId);
          const isSel = b.batchId === activeBatch.batchId;
          return (
            <button
              key={b.batchId}
              type="button"
              onClick={() => onSelectBatchId(b.batchId)}
              className={`text-right p-3.5 rounded-2xl border transition-all cursor-pointer ${
                isSel ? 'bg-slate-800 shadow-lg scale-[1.02]' : 'bg-slate-900/80 hover:bg-slate-800/60'
              }`}
              style={{ borderColor: isSel ? b.color : '#1e293b' }}
            >
              <div className="text-xs font-mono font-black" style={{ color: b.color }}>
                {b.label}
              </div>
              <div className="text-lg font-black font-mono text-white mt-1">{fmt(d?.totalCount, 0)} لاگ</div>
              <div className="text-[10px] text-slate-400 mt-0.5">کلیک جهت مشاهده ردیف‌ها</div>
            </button>
          );
        })}
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl overflow-x-auto">
        <h3 className="text-sm font-black text-white mb-3 flex items-center gap-2">
          <Database className="w-4 h-4 text-blue-400" />
          <span>
            نمونه لاگ‌های ثبت‌شده برای <span style={{ color: activeBatch.color }}>{activeBatch.label}</span> (۱۵ رکورد اخیر)
          </span>
        </h3>
        <table className="w-full text-right text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2 px-2">تاریخ</th>
              <th className="py-2 px-2">ساعت</th>
              <th className="py-2 px-2">الکل</th>
              <th className="py-2 px-2">اسید</th>
              <th className="py-2 px-2">عدد اسیدی</th>
              <th className="py-2 px-2">محصول</th>
              <th className="py-2 px-2">درجه</th>
              <th className="py-2 px-2">دمای ستون</th>
              <th className="py-2 px-2">فشار</th>
            </tr>
          </thead>
          <tbody>
            {(activeData?.items ?? []).map((l) => (
              <tr key={l.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 font-mono">
                <td className="py-2 px-2 text-slate-300">{l.date}</td>
                <td className="py-2 px-2 text-amber-300">{l.inspectionTime}</td>
                <td className="py-2 px-2">{fmt(l.alcoholIn, 0)}</td>
                <td className="py-2 px-2">{fmt(l.acidIn, 0)}</td>
                <td className="py-2 px-2 text-emerald-300">{fmt(l.acidNum, 2)}</td>
                <td className="py-2 px-2 text-cyan-300 font-bold">{fmt(l.productAmount, 0)}</td>
                <td className="py-2 px-2">{fmt(l.productDeg, 1)}°</td>
                <td className="py-2 px-2">{fmt(l.distilTopTemp, 1)}°C</td>
                <td className="py-2 px-2">{fmt(l.reactorPress, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
