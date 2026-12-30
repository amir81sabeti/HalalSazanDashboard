import * as echarts from 'echarts';
import {
  TahmasbiSummaryData,
  MonthlyProductionItem,
  QualityStabilityBracket,
  ReactorComparisonMonthItem,
} from '@/services/data/excelReportData';
import { BreakdownReportResponse } from '@/services/queries/useExcelReportData';

export interface RenderedWordChart {
  id: string;
  title: string;
  subtitle?: string;
  base64Png: string; // raw base64 without data:image/png;base64, prefix
  width: number;
  height: number;
}

const FONT_FAMILY = 'Vazirmatn, Tahoma, Arial, sans-serif';

/**
 * رندر آف‌اسکرین یک آپشن ECharts با تم روشن چاپ‌پسند و خروجی PNG باکیفیت (2x)
 */
export const renderEChartsToPng = (
  option: echarts.EChartsOption,
  width: number = 900,
  height: number = 380
): string => {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '-99999px';
  container.style.width = `${width}px`;
  container.style.height = `${height}px`;
  container.style.pointerEvents = 'none';
  document.body.appendChild(container);

  try {
    const chart = echarts.init(container, undefined, {
      renderer: 'canvas',
      width,
      height,
    });
    chart.setOption({
      animation: false,
      backgroundColor: '#ffffff',
      textStyle: { fontFamily: FONT_FAMILY },
      ...option,
    });
    const dataUrl = chart.getDataURL({
      type: 'png',
      pixelRatio: 2,
      backgroundColor: '#ffffff',
    });
    chart.dispose();
    return dataUrl.replace(/^data:image\/png;base64,/, '');
  } finally {
    document.body.removeChild(container);
  }
};

/**
 * نمودار ۳ گیج راندمان زمانی (تب ۱ - Tahmasbi Report)
 */
export const renderTahmasbiGaugesChart = (data: TahmasbiSummaryData): RenderedWordChart => {
  const makeGauge = (centerX: string, title: string, value: number, color: string) => ({
    type: 'gauge' as const,
    startAngle: 180,
    endAngle: 0,
    center: [centerX, '74%'],
    radius: '78%',
    min: 0,
    max: 100,
    splitNumber: 5,
    axisLine: {
      lineStyle: {
        width: 14,
        color: [
          [Math.min(1, Math.max(0, (value || 0) / 100)), color] as [number, string],
          [1, '#e2e8f0'] as [number, string],
        ],
      },
    },
    pointer: {
      length: '55%',
      width: 5,
      itemStyle: { color: '#0f172a' },
    },
    axisTick: { length: 6, lineStyle: { color: '#94a3b8', width: 1 } },
    splitLine: { length: 12, lineStyle: { color: '#64748b', width: 1.5 } },
    axisLabel: { color: '#475569', fontSize: 10, distance: -30 },
    title: {
      offsetCenter: [0, '26%'],
      fontSize: 13,
      color: '#0f172a',
      fontWeight: 'bold' as const,
      fontFamily: FONT_FAMILY,
    },
    detail: {
      fontSize: 20,
      offsetCenter: [0, '-12%'],
      formatter: '{value}%',
      color: '#0f172a',
      fontWeight: 'bold' as const,
      fontFamily: 'Tahoma, Arial, sans-serif',
    },
    data: [{ value: Number((value || 0).toFixed(1)), name: title }],
  });

  const base64Png = renderEChartsToPng(
    {
      series: [
        makeGauge('18%', 'راندمان محصول‌گیری', data.productEfficiency, '#10b981'),
        makeGauge('50%', 'راندمان آبگیری', data.waterEfficiency, '#06b6d4'),
        makeGauge('82%', 'راندمان کل تولید', data.productionEfficiency, '#f59e0b'),
      ],
    },
    900,
    270
  );

  return {
    id: 'chart_tahmasbi_gauges',
    title: 'نمودار گیج‌های راندمان زمانی تولید',
    subtitle: 'راندمان زمانی محصول‌گیری، آبگیری و کل تولید',
    base64Png,
    width: 640,
    height: 192,
  };
};

/**
 * نمودار تولید روزانه و تجمعی آیزوتروپ (تب ۲ - Chart 2)
 */
export const renderMonthlyProductionChart = (items: MonthlyProductionItem[]): RenderedWordChart => {
  const dates = items.map((d) => d.date);
  const values = items.map((d) => d.amount);
  const cumulative = items.map((d) => d.cumulative);

  const base64Png = renderEChartsToPng(
    {
      legend: {
        data: ['تولید روزانه آیزوتروپ', 'تولید تجمعی ماه'],
        textStyle: { color: '#1e293b', fontSize: 12, fontFamily: FONT_FAMILY },
        top: 8,
      },
      grid: { left: '6%', right: '6%', bottom: '16%', top: '18%', containLabel: true },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: '#94a3b8' } },
        axisLabel: { color: '#334155', fontSize: 11, rotate: dates.length > 12 ? 40 : 0 },
      },
      yAxis: [
        {
          type: 'value',
          name: 'تولید روزانه (L)',
          nameTextStyle: { color: '#334155', fontSize: 11, fontFamily: FONT_FAMILY },
          axisLabel: {
            color: '#475569',
            formatter: (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`),
          },
          splitLine: { lineStyle: { color: '#e2e8f0' } },
        },
        {
          type: 'value',
          name: 'تجمعی (L)',
          nameTextStyle: { color: '#334155', fontSize: 11, fontFamily: FONT_FAMILY },
          axisLabel: {
            color: '#475569',
            formatter: (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`),
          },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'تولید روزانه آیزوتروپ',
          type: 'bar',
          data: values,
          itemStyle: { color: '#0284c7', borderRadius: [4, 4, 0, 0] },
        },
        {
          name: 'تولید تجمعی ماه',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          data: cumulative,
          itemStyle: { color: '#d97706' },
          lineStyle: { width: 3 },
        },
      ],
    },
    900,
    360
  );

  return {
    id: 'chart_monthly_production',
    title: 'نمودار تولید روزانه و تجمعی آیزوتروپ (Chart 2)',
    base64Png,
    width: 640,
    height: 256,
  };
};

/**
 * نمودار دایره‌ای حجم آیزوتروپ در بازه‌های کیفی (تب ۳ - Chart 3)
 */
export const renderQualityVolumeChart = (items: QualityStabilityBracket[]): RenderedWordChart => {
  const colors = ['#ef4444', '#f97316', '#eab308', '#10b981', '#3b82f6'];
  const base64Png = renderEChartsToPng(
    {
      legend: {
        orient: 'vertical',
        right: 12,
        top: 'center',
        textStyle: { color: '#1e293b', fontSize: 12, fontFamily: FONT_FAMILY },
        formatter: (name: string) => {
          const it = items.find((x) => x.rangeName === name);
          return it ? `${name} (${it.volumePercent}%)` : name;
        },
      },
      series: [
        {
          name: 'میزان آیزوتروپ در بازه‌های کیفی',
          type: 'pie',
          radius: ['42%', '72%'],
          center: ['30%', '50%'],
          itemStyle: { borderRadius: 6, borderColor: '#ffffff', borderWidth: 2 },
          label: { show: true, formatter: '{d}%', color: '#0f172a', fontSize: 11, fontWeight: 'bold' },
          data: items.map((item, idx) => ({
            value: item.volumeLiter,
            name: item.rangeName,
            itemStyle: { color: colors[idx % colors.length] },
          })),
        },
      ],
    },
    820,
    320
  );

  return {
    id: 'chart_quality_volume',
    title: 'نمودار میزان آیزوتروپ در بازه‌های کیفی (Chart 3)',
    base64Png,
    width: 620,
    height: 242,
  };
};

/**
 * نمودار دایره‌ای ساعات پایداری سیستم (تب ۳ - Chart 4)
 */
export const renderQualityHoursChart = (items: QualityStabilityBracket[]): RenderedWordChart => {
  const colors = ['#f43f5e', '#fb923c', '#facc15', '#059669', '#2563eb'];
  const base64Png = renderEChartsToPng(
    {
      legend: {
        orient: 'vertical',
        right: 12,
        top: 'center',
        textStyle: { color: '#1e293b', fontSize: 12, fontFamily: FONT_FAMILY },
        formatter: (name: string) => {
          const it = items.find((x) => x.rangeName === name);
          return it ? `${name} (${it.hoursPercent}%)` : name;
        },
      },
      series: [
        {
          name: 'میزان ساعات پایداری سیستم',
          type: 'pie',
          radius: ['42%', '72%'],
          center: ['30%', '50%'],
          itemStyle: { borderRadius: 6, borderColor: '#ffffff', borderWidth: 2 },
          label: { show: true, formatter: '{d}%', color: '#0f172a', fontSize: 11, fontWeight: 'bold' },
          data: items.map((item, idx) => ({
            value: item.hours,
            name: item.rangeName,
            itemStyle: { color: colors[idx % colors.length] },
          })),
        },
      ],
    },
    820,
    320
  );

  return {
    id: 'chart_quality_hours',
    title: 'نمودار میزان ساعات پایداری سیستم (Chart 4)',
    base64Png,
    width: 620,
    height: 242,
  };
};

/**
 * نمودار میله‌ای تجمیعی ماهانه ساعات تولید و توقف (تب ۴ - Chart 6)
 */
export const renderBreakdownMonthlyChart = (data: BreakdownReportResponse): RenderedWordChart => {
  const base64Png = renderEChartsToPng(
    {
      legend: {
        data: ['مجموع ساعات تولید', 'مجموع ساعات توقف'],
        textStyle: { color: '#1e293b', fontSize: 12, fontFamily: FONT_FAMILY },
        top: 8,
      },
      grid: { left: '5%', right: '5%', bottom: '12%', top: '18%', containLabel: true },
      xAxis: {
        type: 'category',
        data: (data.monthlyBreakdown ?? []).map((m) => m.monthName),
        axisLine: { lineStyle: { color: '#94a3b8' } },
        axisLabel: { color: '#0f172a', fontSize: 12, fontFamily: FONT_FAMILY },
      },
      yAxis: {
        type: 'value',
        name: 'ساعت',
        nameTextStyle: { color: '#334155', fontSize: 11, fontFamily: FONT_FAMILY },
        axisLabel: { color: '#475569', fontSize: 11 },
        splitLine: { lineStyle: { color: '#e2e8f0' } },
      },
      series: [
        {
          name: 'مجموع ساعات تولید',
          type: 'bar',
          stack: 'monthHours',
          data: (data.monthlyBreakdown ?? []).map((m) => m.productionHours),
          itemStyle: { color: '#38bdf8' },
          label: {
            show: true,
            position: 'inside',
            color: '#0f172a',
            fontSize: 10,
            fontWeight: 'bold',
            formatter: (p: any) => (Number(p.value) > 40 ? `${Number(p.value).toFixed(0)}` : ''),
          },
        },
        {
          name: 'مجموع ساعات توقف',
          type: 'bar',
          stack: 'monthHours',
          data: (data.monthlyBreakdown ?? []).map((m) => m.stopHours),
          itemStyle: { color: '#f97316' },
          label: {
            show: true,
            position: 'inside',
            color: '#ffffff',
            fontSize: 10,
            fontWeight: 'bold',
            formatter: (p: any) => (Number(p.value) > 40 ? `${Number(p.value).toFixed(0)}` : ''),
          },
        },
      ],
    },
    920,
    360
  );

  return {
    id: 'chart_breakdown_monthly',
    title: 'نمودار مجموع ساعات تولید و توقف به تفکیک ماه (Chart 6)',
    base64Png,
    width: 640,
    height: 250,
  };
};

/**
 * نمودار دایره‌ای سهم زمانی دلایل توقفات (تب ۴ - Chart 9)
 */
export const renderStopReasonsChart = (data: BreakdownReportResponse): RenderedWordChart => {
  const colors = ['#f97316', '#84cc16', '#eab308', '#06b6d4', '#94a3b8', '#a855f7'];
  const reasons = data.stopReasons ?? [];
  const base64Png = renderEChartsToPng(
    {
      legend: {
        orient: 'vertical',
        right: 12,
        top: 'middle',
        textStyle: { color: '#0f172a', fontSize: 12, fontFamily: FONT_FAMILY },
        formatter: (name: string) => {
          const item = reasons.find((r) => r.reason === name);
          return item ? `${name} (${item.percent}% - ${item.hours}h)` : name;
        },
      },
      series: [
        {
          name: 'سهم زمانی دلایل توقف',
          type: 'pie',
          radius: ['42%', '72%'],
          center: ['28%', '50%'],
          itemStyle: { borderRadius: 6, borderColor: '#ffffff', borderWidth: 2 },
          label: { show: true, formatter: '{d}%', color: '#0f172a', fontSize: 11, fontWeight: 'bold' },
          data: reasons.map((s, idx) => ({
            value: s.hours,
            name: s.reason,
            itemStyle: { color: colors[idx % colors.length] },
          })),
        },
      ],
    },
    820,
    320
  );

  return {
    id: 'chart_breakdown_reasons',
    title: 'نمودار سهم زمانی دلایل توقفات (Chart 9)',
    base64Png,
    width: 620,
    height: 242,
  };
};

/**
 * نمودار دایره‌ای تفکیک نوع وقوع توقفات (بین تولید vs حین تولید)
 */
export const renderOccurrencePieChart = (data: BreakdownReportResponse): RenderedWordChart => {
  const occs = data.occurrenceTypes ?? [];
  const base64Png = renderEChartsToPng(
    {
      legend: {
        orient: 'vertical',
        right: 16,
        top: 'middle',
        textStyle: { color: '#0f172a', fontSize: 12, fontFamily: FONT_FAMILY },
        formatter: (name: string) => {
          const item = occs.find((o) => o.occurrenceName === name);
          return item ? `${name} (${item.percent}% - ${item.hours}h)` : name;
        },
      },
      series: [
        {
          name: 'تفکیک نوع وقوع توقف',
          type: 'pie',
          radius: ['42%', '72%'],
          center: ['30%', '50%'],
          itemStyle: { borderRadius: 6, borderColor: '#ffffff', borderWidth: 2 },
          label: { show: true, formatter: '{d}%', color: '#0f172a', fontSize: 12, fontWeight: 'bold' },
          data: occs.map((o) => ({
            value: o.hours,
            name: o.occurrenceName,
            itemStyle: { color: o.occurrenceName.includes('بین') ? '#38bdf8' : '#f97316' },
          })),
        },
      ],
    },
    820,
    300
  );

  return {
    id: 'chart_breakdown_occurrence',
    title: 'نمودار مجموع ساعات توقفات به تفکیک نوع وقوع (Standby / In-Process)',
    base64Png,
    width: 620,
    height: 227,
  };
};

/**
 * نمودار دایره‌ای سهم ساعات تولید و توقفات
 */
export const renderProdStopShareChart = (data: BreakdownReportResponse): RenderedWordChart => {
  const prod = Number((data.productionHours || 0).toFixed(2));
  const stop = Number((data.totalStopHours || 0).toFixed(2));
  const total = prod + stop || 1;
  const prodPct = ((prod / total) * 100).toFixed(2);
  const stopPct = ((stop / total) * 100).toFixed(2);

  const base64Png = renderEChartsToPng(
    {
      legend: {
        orient: 'vertical',
        right: 16,
        top: 'middle',
        textStyle: { color: '#0f172a', fontSize: 12, fontFamily: FONT_FAMILY },
        formatter: (name: string) =>
          name.includes('تولید')
            ? `${name} (${prodPct}% - ${prod}h)`
            : `${name} (${stopPct}% - ${stop}h)`,
      },
      series: [
        {
          name: 'سهم ساعات تولید و توقفات',
          type: 'pie',
          radius: ['42%', '72%'],
          center: ['30%', '50%'],
          itemStyle: { borderRadius: 6, borderColor: '#ffffff', borderWidth: 2 },
          label: { show: true, formatter: '{d}%', color: '#0f172a', fontSize: 12, fontWeight: 'bold' },
          data: [
            { value: prod, name: 'مجموع ساعات تولید', itemStyle: { color: '#38bdf8' } },
            { value: stop, name: 'مجموع ساعات توقف', itemStyle: { color: '#f97316' } },
          ],
        },
      ],
    },
    820,
    300
  );

  return {
    id: 'chart_breakdown_prod_stop',
    title: 'نمودار سهم ساعات تولید و توقفات',
    base64Png,
    width: 620,
    height: 227,
  };
};

/**
 * نمودار مقایسه تولید ماهانه رآکتورها (تب ۵ - Chart 1)
 */
export const renderReactorComparisonChart = (items: ReactorComparisonMonthItem[]): RenderedWordChart => {
  const base64Png = renderEChartsToPng(
    {
      legend: {
        data: ['رآکتور ۳', 'رآکتور ۴', 'رآکتور ۳۶', 'جمع کل'],
        textStyle: { color: '#1e293b', fontSize: 12, fontFamily: FONT_FAMILY },
        top: 8,
      },
      grid: { left: '6%', right: '5%', bottom: '12%', top: '18%', containLabel: true },
      xAxis: {
        type: 'category',
        data: items.map((d) => d.monthName),
        axisLine: { lineStyle: { color: '#94a3b8' } },
        axisLabel: { color: '#0f172a', fontSize: 12, fontFamily: FONT_FAMILY },
      },
      yAxis: {
        type: 'value',
        name: 'لیتر آیزوتروپ',
        nameTextStyle: { color: '#334155', fontSize: 11, fontFamily: FONT_FAMILY },
        axisLabel: {
          color: '#475569',
          formatter: (val: number) => (val >= 1000 ? `${(val / 1000).toFixed(0)}k` : `${val}`),
        },
        splitLine: { lineStyle: { color: '#e2e8f0' } },
      },
      series: [
        { name: 'رآکتور ۳', type: 'bar', data: items.map((d) => d.reactor3), itemStyle: { color: '#f59e0b', borderRadius: [4, 4, 0, 0] } },
        { name: 'رآکتور ۴', type: 'bar', data: items.map((d) => d.reactor4), itemStyle: { color: '#06b6d4', borderRadius: [4, 4, 0, 0] } },
        { name: 'رآکتور ۳۶', type: 'bar', data: items.map((d) => d.reactor36), itemStyle: { color: '#a855f7', borderRadius: [4, 4, 0, 0] } },
        { name: 'جمع کل', type: 'line', data: items.map((d) => d.total), itemStyle: { color: '#10b981' }, lineStyle: { width: 3 } },
      ],
    },
    920,
    360
  );

  return {
    id: 'chart_reactor_comparison',
    title: 'نمودار مقایسه حجم تولید رآکتورهای ۳، ۴ و ۳۶ (Chart 1)',
    base64Png,
    width: 640,
    height: 250,
  };
};

/**
 * نمودار دایره‌ای سهم زمانی دلایل توقفات به تفکیک «حین تولید» یا «بین تولید» (برای گزارش تحلیلی مدیریت)
 */
export const renderStopReasonsByTypeChart = (
  items: { reason: string; hours: number; percent: number }[],
  chartId: string,
  title: string
): RenderedWordChart => {
  const palette = ['#2563eb', '#f97316', '#10b981', '#8b5cf6', '#ef4444', '#eab308', '#06b6d4'];
  const validItems = items.filter((i) => i.hours > 0);
  const total = validItems.reduce((s, i) => s + i.hours, 0) || 1;
  const chartData =
    validItems.length > 0
      ? validItems.map((item, idx) => ({
          value: Number(item.hours.toFixed(2)),
          name: item.reason,
          itemStyle: { color: palette[idx % palette.length] },
        }))
      : [{ value: 1, name: 'بدون توقف ثبت‌شده', itemStyle: { color: '#cbd5e1' } }];

  const base64Png = renderEChartsToPng(
    {
      title: {
        text: title,
        left: 'center',
        top: 6,
        textStyle: { color: '#1b365d', fontSize: 13, fontWeight: 'bold', fontFamily: FONT_FAMILY },
      },
      legend: {
        orient: 'vertical',
        right: 12,
        top: 'middle',
        textStyle: { color: '#0f172a', fontSize: 11, fontFamily: FONT_FAMILY },
        formatter: (name: string) => {
          const found = validItems.find((i) => i.reason === name);
          if (!found) return name;
          const pct = ((found.hours / total) * 100).toFixed(1);
          return `${name} (${pct}%)`;
        },
      },
      series: [
        {
          name: title,
          type: 'pie',
          radius: ['36%', '68%'],
          center: ['33%', '55%'],
          itemStyle: { borderRadius: 5, borderColor: '#ffffff', borderWidth: 2 },
          label: {
            show: validItems.length > 0,
            formatter: '{d}%',
            color: '#0f172a',
            fontSize: 11,
            fontWeight: 'bold',
            fontFamily: FONT_FAMILY,
          },
          data: chartData,
        },
      ],
    },
    760,
    310
  );

  return {
    id: chartId,
    title,
    base64Png,
    width: 470,
    height: 192,
  };
};
