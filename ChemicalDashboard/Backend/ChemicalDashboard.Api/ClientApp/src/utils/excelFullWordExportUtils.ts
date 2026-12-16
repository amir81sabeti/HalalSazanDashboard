import {
  TahmasbiSummaryData,
  MonthlyProductionItem,
  QualityStabilityBracket,
  ReactorComparisonMonthItem,
  MassBalanceItem,
  RawLogSampleItem,
} from '@/services/data/excelReportData';
import { BreakdownReportResponse } from '@/services/queries/useExcelReportData';
import { TahmasbiExportMeta } from '@/utils/tahmasbiExportUtils';
import {
  RenderedWordChart,
  renderTahmasbiGaugesChart,
  renderMonthlyProductionChart,
  renderQualityVolumeChart,
  renderQualityHoursChart,
  renderBreakdownMonthlyChart,
  renderStopReasonsChart,
  renderOccurrencePieChart,
  renderProdStopShareChart,
  renderReactorComparisonChart,
} from '@/utils/excelWordChartRenderer';

export type ExcelWordSectionType =
  | 'all'
  | 'tahmasbi'
  | 'monthly'
  | 'stability'
  | 'breakdown'
  | 'reactors'
  | 'massBalance'
  | 'rawDatabase';

export type SingleChartExportKey =
  | 'tahmasbiGauges'
  | 'monthlyProduction'
  | 'qualityVolume'
  | 'qualityHours'
  | 'breakdownMonthly'
  | 'breakdownReasons'
  | 'breakdownOccurrence'
  | 'breakdownProdStop'
  | 'reactorComparison';

export interface ExcelFullExportData {
  tahmasbi?: TahmasbiSummaryData;
  monthly?: MonthlyProductionItem[];
  stability?: QualityStabilityBracket[];
  breakdown?: BreakdownReportResponse;
  reactors?: ReactorComparisonMonthItem[];
  massBalance?: MassBalanceItem[];
  rawLogs?: RawLogSampleItem[];
  rawLogsTotalCount?: number;
}

export interface ExcelFullExportMeta extends TahmasbiExportMeta {
  dataSourceLabel?: string;
  dateRangeText?: string;
}

const escapeHtml = (value: string | number | undefined | null): string => {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const getCurrentDateTimeShamsi = (): string => {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toLocaleDateString('fa-IR');
  }
};

const formatNum = (val: number | undefined | null, decimals?: number): string => {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n)) return '0';
  if (typeof decimals === 'number') {
    return n.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }
  return n.toLocaleString('en-US');
};

/**
 * تبدیل رشته Base64 به خطوط ۷۶ کاراکتری استاندارد RFC 2045 برای MHTML مایکروسافت ورد
 */
const wrapBase64 = (b64: string): string => {
  const chunks: string[] = [];
  for (let i = 0; i < b64.length; i += 76) {
    chunks.push(b64.slice(i, i + 76));
  }
  return chunks.join('\r\n');
};

const chartLocation = (id: string) => `file:///C:/halalsazan_charts/${id}.png`;

const buildChartBlockHtml = (chart: RenderedWordChart): string => `
  <div class="chart-box">
    <div class="chart-title">${escapeHtml(chart.title)}</div>
    ${chart.subtitle ? `<div class="chart-subtitle">${escapeHtml(chart.subtitle)}</div>` : ''}
    <div style="text-align: center; margin-top: 6px;">
      <img src="${chartLocation(chart.id)}" width="${chart.width}" height="${chart.height}" alt="${escapeHtml(chart.title)}" style="max-width: 100%; height: auto;" />
    </div>
  </div>
`;

const buildTahmasbiSectionHtml = (
  data: TahmasbiSummaryData,
  charts: RenderedWordChart[]
): string => {
  const gaugesChart = renderTahmasbiGaugesChart(data);
  charts.push(gaugesChart);

  const inputRows = [
    { param: 'میزان الکل ورودی', value: formatNum(data.inputAlcoholLiter), unit: 'لیتر' },
    { param: 'میانگین درجه الکل ورودی', value: `${formatNum(data.avgAlcoholDegree, 2)}°`, unit: 'درجه خلوص' },
    { param: 'میزان اسید ورودی', value: formatNum(data.inputAcidLiter), unit: 'لیتر / کیلوگرم' },
    { param: 'تعداد ساعت تزریق اسید', value: data.acidInjectHoursFormatted || `${formatNum(data.acidInjectHours, 2)} h`, unit: 'ساعت:دقیقه' },
    { param: 'تعداد ساعت تزریق الکل', value: data.alcoholInjectHoursFormatted || `${formatNum(data.alcoholInjectHours, 2)} h`, unit: 'ساعت:دقیقه' },
    { param: 'تعداد کل ساعات خالص تولیدی', value: data.netProductionHoursFormatted || `${formatNum(data.netProductionHours, 2)} h`, unit: 'ساعت:دقیقه' },
    { param: 'مجموع کل زمان تولید', value: data.totalProductionHoursFormatted || `${formatNum(data.totalProductionHours, 2)} h`, unit: 'ساعت:دقیقه' },
  ];

  const outputRows = [
    { param: 'میزان آیزوتروپ خروجی', value: formatNum(data.outputAzeotropeLiter), unit: 'لیتر' },
    { param: 'میانگین درجه آیزوتروپ خروجی', value: `${formatNum(data.avgAzeotropeDegree, 2)}°`, unit: 'درجه خلوص' },
    { param: 'میزان آب خارج شده', value: formatNum(data.outputWaterLiter), unit: 'لیتر' },
    { param: 'تعداد ساعت محصول‌گیری', value: data.productHoursFormatted || `${formatNum(data.productHours, 2)} h`, unit: 'ساعت:دقیقه' },
    { param: 'تعداد ساعت آبگیری', value: data.waterDrainHoursFormatted || `${formatNum(data.waterDrainHours, 2)} h`, unit: 'ساعت:دقیقه' },
    { param: 'تعداد کل ساعات توقفات', value: data.stopHoursFormatted || `${formatNum(data.stopHours, 2)} h`, unit: 'ساعت:دقیقه' },
  ];

  const flowRows = (data.flowRates ?? []).map((flow) => {
    const ratio = flow.inOperationRate > 0 ? (flow.overallRate / flow.inOperationRate) * 100 : 0;
    return {
      name: flow.name,
      inOp: formatNum(flow.inOperationRate, 1),
      overall: formatNum(flow.overallRate, 1),
      ratio: `${ratio.toFixed(1)}%`,
      unit: flow.unit || 'L/h',
    };
  });

  const totalHrs = Math.max(1, data.totalProductionHours || 1);
  const hoursBreakdown = [
    { label: 'ساعت تزریق اسید', hrs: data.acidInjectHours },
    { label: 'ساعت تزریق الکل', hrs: data.alcoholInjectHours },
    { label: 'ساعت محصول‌گیری فعال', hrs: data.productHours },
    { label: 'ساعت آبگیری از سامانه', hrs: data.waterDrainHours },
    { label: 'تعداد کل ساعات خالص تولیدی', hrs: data.netProductionHours, highlight: 'emerald' },
    { label: 'تعداد کل ساعات توقفات', hrs: data.stopHours, highlight: 'rose' },
    { label: 'مجموع کل زمان دوره تولید', hrs: data.totalProductionHours, highlight: 'total' },
  ];

  return `
    <div class="section-banner">بخش ۱: خلاصه وضعیت و راندمان تولید (Tahmasbi Report)</div>

    <table class="kpi-table">
      <tr>
        <td class="kpi-cell">
          <div class="kpi-title">راندمان زمانی محصول‌گیری</div>
          <div class="kpi-value" style="color: #047857;">${formatNum(data.productEfficiency, 1)}%</div>
          <div class="kpi-sub">${formatNum(data.productHours, 2)} ساعت محصول / ${formatNum(data.netProductionHours, 2)} ساعت خالص</div>
        </td>
        <td class="kpi-cell">
          <div class="kpi-title">راندمان زمانی آبگیری</div>
          <div class="kpi-value" style="color: #0284c7;">${formatNum(data.waterEfficiency, 1)}%</div>
          <div class="kpi-sub">${formatNum(data.waterDrainHours, 2)} ساعت آبگیری / ${formatNum(data.netProductionHours, 2)} ساعت خالص</div>
        </td>
        <td class="kpi-cell">
          <div class="kpi-title">راندمان زمانی کل تولید</div>
          <div class="kpi-value" style="color: #b45309;">${formatNum(data.productionEfficiency, 1)}%</div>
          <div class="kpi-sub">${formatNum(data.netProductionHours, 2)} ساعت تولید / ${formatNum(data.totalProductionHours, 2)} ساعت کل</div>
        </td>
      </tr>
    </table>

    ${buildChartBlockHtml(gaugesChart)}

    <div class="sub-title">۱-۱. جدول ورودی مواد اولیه</div>
    <table class="report-table">
      <thead>
        <tr>
          <th style="width: 45px;">ردیف</th>
          <th>عنوان پارامتر</th>
          <th style="width: 150px;">مقدار ثبت شده</th>
          <th style="width: 120px;">واحد</th>
        </tr>
      </thead>
      <tbody>
        ${inputRows
          .map(
            (r, idx) => `
          <tr>
            <td class="center">${idx + 1}</td>
            <td class="bold">${escapeHtml(r.param)}</td>
            <td class="center num" style="color: #b45309;">${escapeHtml(r.value)}</td>
            <td class="center muted">${escapeHtml(r.unit)}</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>

    <div class="sub-title">۱-۲. جدول خروجی محصولات</div>
    <table class="report-table">
      <thead>
        <tr>
          <th style="width: 45px;">ردیف</th>
          <th>عنوان پارامتر خروجی</th>
          <th style="width: 150px;">مقدار واقعی / ساعت</th>
          <th style="width: 120px;">واحد</th>
        </tr>
      </thead>
      <tbody>
        ${outputRows
          .map(
            (r, idx) => `
          <tr>
            <td class="center">${idx + 1}</td>
            <td class="bold">${escapeHtml(r.param)}</td>
            <td class="center num" style="color: #047857;">${escapeHtml(r.value)}</td>
            <td class="center muted">${escapeHtml(r.unit)}</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>

    <div class="sub-title">۱-۳. میانگین نرخ ورودی و خروجی مواد و محصولات (L/h)</div>
    <table class="report-table">
      <thead>
        <tr>
          <th style="width: 45px;">ردیف</th>
          <th>عنوان شاخص</th>
          <th style="width: 130px;">در زمان عملیات</th>
          <th style="width: 130px;">در کل زمان تولیدی</th>
          <th style="width: 90px;">ضریب کارایی</th>
          <th style="width: 70px;">واحد</th>
        </tr>
      </thead>
      <tbody>
        ${flowRows
          .map(
            (r, idx) => `
          <tr>
            <td class="center">${idx + 1}</td>
            <td class="bold">${escapeHtml(r.name)}</td>
            <td class="center num" style="color: #0284c7;">${escapeHtml(r.inOp)}</td>
            <td class="center num" style="color: #b45309;">${escapeHtml(r.overall)}</td>
            <td class="center num">${escapeHtml(r.ratio)}</td>
            <td class="center muted">${escapeHtml(r.unit)}</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>

    <div class="sub-title">۱-۴. تفکیک ساعات کارکرد سیستم در دوره گزارش</div>
    <table class="report-table">
      <thead>
        <tr>
          <th>بخش فرآیندی</th>
          <th style="width: 140px;">تعداد ساعات (h)</th>
          <th style="width: 130px;">سهم از کل دوره</th>
        </tr>
      </thead>
      <tbody>
        ${hoursBreakdown
          .map((row) => {
            const pct = row.highlight === 'total' ? '100%' : `${((row.hrs / totalHrs) * 100).toFixed(2)}%`;
            const rowStyle =
              row.highlight === 'emerald'
                ? 'background-color: #ecfdf5; font-weight: bold;'
                : row.highlight === 'rose'
                  ? 'background-color: #fff1f2; font-weight: bold;'
                  : row.highlight === 'total'
                    ? 'background-color: #e2e8f0; font-weight: bold;'
                    : '';
            return `
          <tr style="${rowStyle}">
            <td>${escapeHtml(row.label)}</td>
            <td class="center num">${formatNum(row.hrs, 2)} h</td>
            <td class="center num">${pct}</td>
          </tr>`;
          })
          .join('')}
      </tbody>
    </table>
  `;
};

const buildMonthlySectionHtml = (
  items: MonthlyProductionItem[],
  charts: RenderedWordChart[]
): string => {
  const totalAmount = items.reduce((acc, c) => acc + c.amount, 0);
  const maxAmount = items.length > 0 ? Math.max(...items.map((m) => m.amount)) : 0;
  const avgAmount = items.length > 0 ? Math.round(totalAmount / items.length) : 0;

  let chartHtml = '';
  if (items.length > 0) {
    const monthlyChart = renderMonthlyProductionChart(items);
    charts.push(monthlyChart);
    chartHtml = buildChartBlockHtml(monthlyChart);
  }

  return `
    <div class="section-banner">بخش ۲: روند تولید در ماه (تولید در ماه)</div>

    <table class="kpi-table">
      <tr>
        <td class="kpi-cell">
          <div class="kpi-title">مجموع تولید دوره</div>
          <div class="kpi-value" style="color: #0284c7;">${formatNum(totalAmount)} لیتر</div>
          <div class="kpi-sub">تعداد روزهای ثبت شده: ${items.length} روز</div>
        </td>
        <td class="kpi-cell">
          <div class="kpi-title">بالاترین رکورد روزانه</div>
          <div class="kpi-value" style="color: #047857;">${formatNum(maxAmount)} لیتر</div>
          <div class="kpi-sub">پیک تولید ثبت شده</div>
        </td>
        <td class="kpi-cell">
          <div class="kpi-title">میانگین تولید روزانه</div>
          <div class="kpi-value" style="color: #b45309;">${formatNum(avgAmount)} لیتر / روز</div>
          <div class="kpi-sub">محاسبه بر اساس روزهای فعال</div>
        </td>
      </tr>
    </table>

    ${chartHtml}

    <div class="sub-title">جدول داده‌های تولید روزانه و تجمعی (Pivot Data)</div>
    ${
      items.length === 0
        ? '<p class="empty-msg">داده‌ای برای نمایش در این بازه ثبت نشده است.</p>'
        : `<table class="report-table">
            <thead>
              <tr>
                <th style="width: 45px;">ردیف</th>
                <th style="width: 110px;">تاریخ</th>
                <th>میزان آیزوتروپ خروجی (لیتر)</th>
                <th style="width: 100px;">سهم از کل (%)</th>
                <th>مجموع تجمعی تا روز (لیتر)</th>
                <th style="width: 90px;">وضعیت تولید</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .map((row, idx) => {
                  const status = row.amount >= 15000 ? 'عالی' : row.amount >= 7000 ? 'نرمال' : 'متوسط';
                  return `
                <tr>
                  <td class="center">${idx + 1}</td>
                  <td class="center num bold">${escapeHtml(row.date)}</td>
                  <td class="center num" style="color: #0284c7;">${formatNum(row.amount)} L</td>
                  <td class="center num">${formatNum(row.sharePercent, 2)}%</td>
                  <td class="center num">${formatNum(row.cumulative)} L</td>
                  <td class="center bold">${status}</td>
                </tr>`;
                })
                .join('')}
            </tbody>
          </table>`
    }
  `;
};

const buildStabilitySectionHtml = (
  items: QualityStabilityBracket[],
  charts: RenderedWordChart[]
): string => {
  const totalVol = items.reduce((acc, c) => acc + c.volumeLiter, 0);
  const totalHrs = items.reduce((acc, c) => acc + c.hours, 0);

  let chartsHtml = '';
  if (items.length > 0) {
    const volChart = renderQualityVolumeChart(items);
    const hrsChart = renderQualityHoursChart(items);
    charts.push(volChart, hrsChart);
    chartsHtml = buildChartBlockHtml(volChart) + buildChartBlockHtml(hrsChart);
  }

  return `
    <div class="section-banner">بخش ۳: پایداری کیفی سیستم (پایداری کیفی)</div>

    ${chartsHtml}

    <div class="sub-title">جدول محاسباتی پایداری کیفی و نرخ تولید در هر رده خلوص</div>
    ${
      items.length === 0
        ? '<p class="empty-msg">داده‌ای برای پایداری کیفی ثبت نشده است.</p>'
        : `<table class="report-table">
            <thead>
              <tr>
                <th style="width: 45px;">کد</th>
                <th>بازه درجه خلوص آیزوتروپ</th>
                <th>حجم خروجی (لیتر)</th>
                <th style="width: 90px;">درصد حجمی</th>
                <th>ساعت کارکرد (h)</th>
                <th style="width: 100px;">درصد زمانی</th>
                <th>نرخ تولید (L/h)</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .map(
                  (row) => `
                <tr>
                  <td class="center num">${row.code}</td>
                  <td class="bold">${escapeHtml(row.rangeName)}</td>
                  <td class="center num">${formatNum(row.volumeLiter)} L</td>
                  <td class="center num" style="color: #047857;">${formatNum(row.volumePercent, 2)}%</td>
                  <td class="center num">${formatNum(row.hours, 2)} h</td>
                  <td class="center num" style="color: #0284c7;">${formatNum(row.hoursPercent, 2)}%</td>
                  <td class="center num" style="color: #b45309;">${formatNum(row.ratePerHour, 1)} L/h</td>
                </tr>`
                )
                .join('')}
              <tr style="background-color: #e2e8f0; font-weight: bold;">
                <td colspan="2">مجموع کل پایداری سیستم</td>
                <td class="center num" style="color: #047857;">${formatNum(totalVol)} L</td>
                <td class="center num">100%</td>
                <td class="center num" style="color: #0284c7;">${formatNum(totalHrs, 2)} h</td>
                <td class="center num">100%</td>
                <td class="center">-</td>
              </tr>
            </tbody>
          </table>`
    }
  `;
};

const buildBreakdownSectionHtml = (
  data: BreakdownReportResponse,
  charts: RenderedWordChart[]
): string => {
  const totalTime = (data.productionHours || 0) + (data.totalStopHours || 0);
  const prodPct = totalTime > 0 ? ((data.productionHours / totalTime) * 100).toFixed(2) : '0.00';
  const stopPct = totalTime > 0 ? ((data.totalStopHours / totalTime) * 100).toFixed(2) : '0.00';

  const monthlyBarChart = renderBreakdownMonthlyChart(data);
  const reasonsChart = renderStopReasonsChart(data);
  const occurrenceChart = renderOccurrencePieChart(data);
  const prodStopChart = renderProdStopShareChart(data);
  charts.push(monthlyBarChart, reasonsChart, occurrenceChart, prodStopChart);

  return `
    <div class="section-banner">بخش ۴: تحلیل توقفات و قابلیت اطمینان (Breakdown Report)</div>

    <table class="kpi-table">
      <tr>
        <td class="kpi-cell">
          <div class="kpi-title">مجموع ساعات تولید</div>
          <div class="kpi-value" style="color: #047857;">${formatNum(data.productionHours, 2)} h</div>
          <div class="kpi-sub">سهم از کل دوره: ${prodPct}%</div>
        </td>
        <td class="kpi-cell">
          <div class="kpi-title">مجموع ساعات توقفات</div>
          <div class="kpi-value" style="color: #be123c;">${formatNum(data.totalStopHours, 2)} h</div>
          <div class="kpi-sub">سهم از کل دوره: ${stopPct}%</div>
        </td>
        <td class="kpi-cell">
          <div class="kpi-title">توقفات بین تولید (Standby)</div>
          <div class="kpi-value" style="color: #b45309;">${formatNum(data.standbyStopHours, 2)} h</div>
          <div class="kpi-sub">توقفات خارج از فاز فرآیند</div>
        </td>
        <td class="kpi-cell">
          <div class="kpi-title">توقفات حین تولید (In-Process)</div>
          <div class="kpi-value" style="color: #0284c7;">${formatNum(data.inProcessStopHours, 2)} h</div>
          <div class="kpi-sub">توقف و اختلال حین واکنش</div>
        </td>
      </tr>
    </table>

    ${buildChartBlockHtml(monthlyBarChart)}
    ${buildChartBlockHtml(reasonsChart)}
    ${buildChartBlockHtml(occurrenceChart)}
    ${buildChartBlockHtml(prodStopChart)}

    <div class="sub-title">۴-۱. جدول مقایسه ماهانه قابلیت اطمینان و نرخ دسترسی</div>
    <table class="report-table">
      <thead>
        <tr>
          <th>ماه</th>
          <th>ساعات تولید (h)</th>
          <th>ساعات توقف (h)</th>
          <th>مجموع زمان دوره (h)</th>
          <th>درصد دسترسی و آماده‌به‌کاری</th>
        </tr>
      </thead>
      <tbody>
        ${(data.monthlyBreakdown ?? [])
          .map((row) => {
            const total = row.productionHours + row.stopHours;
            return `
          <tr>
            <td class="bold">${escapeHtml(row.monthName)}</td>
            <td class="center num" style="color: #047857;">${formatNum(row.productionHours, 2)} h</td>
            <td class="center num" style="color: #be123c;">${formatNum(row.stopHours, 2)} h</td>
            <td class="center num">${formatNum(total, 2)} h</td>
            <td class="center num bold">${formatNum(row.availabilityPercent, 2)}%</td>
          </tr>`;
          })
          .join('')}
      </tbody>
    </table>

    <div class="sub-title">۴-۲. سهم زمانی دلایل توقفات (Chart 9)</div>
    <table class="report-table">
      <thead>
        <tr>
          <th style="width: 45px;">ردیف</th>
          <th>دلیل توقف</th>
          <th style="width: 140px;">مدت توقف (ساعت)</th>
          <th style="width: 120px;">درصد از کل توقفات</th>
        </tr>
      </thead>
      <tbody>
        ${(data.stopReasons ?? [])
          .map(
            (r, idx) => `
          <tr>
            <td class="center">${idx + 1}</td>
            <td class="bold">${escapeHtml(r.reason)}</td>
            <td class="center num" style="color: #be123c;">${formatNum(r.hours, 2)} h</td>
            <td class="center num bold">${formatNum(r.percent, 2)}%</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>

    <div class="sub-title">۴-۳. تفکیک نوع وقوع توقفات (بین تولید / حین تولید)</div>
    <table class="report-table">
      <thead>
        <tr>
          <th style="width: 45px;">ردیف</th>
          <th>نوع وقوع توقف</th>
          <th style="width: 140px;">مدت زمان (ساعت)</th>
          <th style="width: 120px;">سهم درصدی</th>
        </tr>
      </thead>
      <tbody>
        ${(data.occurrenceTypes ?? [])
          .map(
            (o, idx) => `
          <tr>
            <td class="center">${idx + 1}</td>
            <td class="bold">${escapeHtml(o.occurrenceName)}</td>
            <td class="center num">${formatNum(o.hours, 2)} h</td>
            <td class="center num bold">${formatNum(o.percent, 2)}%</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>
  `;
};

const buildReactorsSectionHtml = (
  items: ReactorComparisonMonthItem[],
  charts: RenderedWordChart[]
): string => {
  const sum3 = items.reduce((acc, c) => acc + c.reactor3, 0);
  const sum4 = items.reduce((acc, c) => acc + c.reactor4, 0);
  const sum36 = items.reduce((acc, c) => acc + c.reactor36, 0);
  const sumTotal = items.reduce((acc, c) => acc + c.total, 0);

  let chartHtml = '';
  if (items.length > 0) {
    const reactorChart = renderReactorComparisonChart(items);
    charts.push(reactorChart);
    chartHtml = buildChartBlockHtml(reactorChart);
  }

  return `
    <div class="section-banner">بخش ۵: مقایسه تولید رآکتورها (Tolid)</div>

    ${chartHtml}

    <div class="sub-title">جدول تجمیعی تولید به تفکیک رآکتور و ماه (Pivot Table)</div>
    ${
      items.length === 0
        ? '<p class="empty-msg">داده‌ای برای مقایسه رآکتورها یافت نشد.</p>'
        : `<table class="report-table">
            <thead>
              <tr>
                <th>ماه تولید</th>
                <th>رآکتور ۳ (لیتر)</th>
                <th>رآکتور ۴ (لیتر)</th>
                <th>رآکتور ۳۶ (لیتر)</th>
                <th>مجموع تولید کارخانه</th>
                <th>وضعیت مقایسه</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .map(
                  (row) => `
                <tr>
                  <td class="bold">${escapeHtml(row.monthName)}</td>
                  <td class="center num" style="color: #b45309;">${formatNum(row.reactor3)} L</td>
                  <td class="center num" style="color: #0284c7;">${formatNum(row.reactor4)} L</td>
                  <td class="center num" style="color: #7c3aed;">${row.reactor36 > 0 ? `${formatNum(row.reactor36)} L` : '-'}</td>
                  <td class="center num bold" style="color: #047857;">${formatNum(row.total)} L</td>
                  <td class="center">${row.reactor4 > row.reactor3 ? 'رآکتور ۴ پیشرو' : 'رآکتور ۳ پیشرو'}</td>
                </tr>`
                )
                .join('')}
              <tr style="background-color: #e2e8f0; font-weight: bold;">
                <td>مجموع کل (Grand Total)</td>
                <td class="center num" style="color: #b45309;">${formatNum(sum3)} L</td>
                <td class="center num" style="color: #0284c7;">${formatNum(sum4)} L</td>
                <td class="center num" style="color: #7c3aed;">${formatNum(sum36)} L</td>
                <td class="center num" style="color: #047857;">${formatNum(sumTotal)} L</td>
                <td class="center">۱۰۰٪ ظرفیت</td>
              </tr>
            </tbody>
          </table>`
    }
  `;
};

const buildMassBalanceSectionHtml = (items: MassBalanceItem[]): string => {
  return `
    <div class="section-banner">بخش ۶: موازنه جرم و بازده شیمیایی (Calbazdeh)</div>

    <div class="formula-box">
      <div style="font-weight: bold; color: #3730a3; margin-bottom: 4px;">معادله استریفیکاسیون و پارامترهای استوکیومتری:</div>
      <div style="direction: ltr; font-family: Consolas, Tahoma, monospace; font-weight: bold; color: #b45309; margin: 6px 0;">
        CH3CH2OH (الکل) + CH3COOH (اسید) &lt;=&gt; CH3COOCH2CH3 (اتیل استات) + H2O (آب)
      </div>
      <div style="font-size: 9pt; color: #475569;">
        واکنش‌گر محدودکننده: اسید استیک (مولار کمتر) &nbsp;|&nbsp; ضریب تبدیل مولار الکل: ۰.۹۰ &nbsp;|&nbsp; ضریب تبدیل مولار اسید: ۰.۸۰
      </div>
    </div>

    <div class="sub-title">جدول موازنه جرمی ورودی، خروجی و انحرافات (Mass Balance)</div>
    ${
      items.length === 0
        ? '<p class="empty-msg">داده‌ای برای موازنه جرمی ثبت نشده است.</p>'
        : `<table class="report-table">
            <thead>
              <tr>
                <th>جزء شیمیایی</th>
                <th>ورودی اولیه (لیتر)</th>
                <th>خروجی واقعی (لیتر)</th>
                <th>موجودی پایان فرایند (لیتر)</th>
                <th>جرم تئوری (کیلوگرم)</th>
                <th>انحراف از محاسبات تئوری</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .map(
                  (item) => `
                <tr>
                  <td class="bold">${escapeHtml(item.component)}</td>
                  <td class="center num" style="color: #0284c7;">${item.inputLiter > 0 ? `${formatNum(item.inputLiter)} L` : '-'}</td>
                  <td class="center num" style="color: #047857;">${item.outputLiter > 0 ? `${formatNum(item.outputLiter)} L` : '-'}</td>
                  <td class="center num">${formatNum(item.remainingLiter)} L</td>
                  <td class="center num">${formatNum(item.theoreticalKg)} Kg</td>
                  <td class="center num bold" style="color: ${Math.abs(item.deviationLiter) < 50 ? '#047857' : '#b45309'};">
                    ${item.deviationLiter > 0 ? `+${formatNum(item.deviationLiter)}` : formatNum(item.deviationLiter)} L
                  </td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>`
    }
  `;
};

const buildRawLogsSectionHtml = (items: RawLogSampleItem[], totalCount?: number): string => {
  const total = totalCount ?? items.length;
  const note =
    total > items.length
      ? `نمایش ${formatNum(items.length)} رکورد اخیر از مجموع ${formatNum(total)} رکورد ثبت شده در پایگاه داده برای فیلتر انتخابی`
      : `تعداد کل رکوردهای نمایش داده شده: ${formatNum(items.length)} رکورد`;

  return `
    <div class="section-banner">بخش ۷: پایگاه داده جامع لاگ‌ها (Total-Database)</div>
    <p style="font-size: 9pt; color: #475569; margin: 4px 0 10px 0;">${note}</p>

    ${
      items.length === 0
        ? '<p class="empty-msg">رکورد لاگی برای فیلتر انتخابی یافت نشد.</p>'
        : `<table class="report-table compact-table">
            <thead>
              <tr>
                <th>شناسه</th>
                <th>تاریخ</th>
                <th>رآکتور / بچ</th>
                <th>ساعت</th>
                <th>الکل (L)</th>
                <th>درجه الکل</th>
                <th>اسید</th>
                <th>عدد اسیدی</th>
                <th>فشار راکتور</th>
                <th>دمای تقطیر</th>
                <th>ریفلاکس</th>
                <th>محصول (L)</th>
                <th>درجه محصول</th>
                <th>آبگیری (L)</th>
                <th>توضیحات</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .map((log) => {
                  const alc = log.alcoholLiter ?? log.alcoholIn ?? 0;
                  const alcDeg = log.alcoholDegree ?? log.alcoholDeg ?? 0;
                  const acid = log.acidKg ?? log.acidIn ?? 0;
                  const acidNum = log.acidNumber ?? log.acidNum ?? 0;
                  const press = log.reactorPressure ?? log.reactorPress ?? 0;
                  const temp = log.distillationTopTemp ?? log.distilTopTemp ?? 0;
                  const prod = log.productAmount ?? log.productSpeed ?? 0;
                  const prodDeg = log.productDegree ?? log.productDeg ?? 0;
                  const water = log.agAmount ?? log.waterOut ?? 0;
                  const desc = log.description || log.desc || '-';
                  return `
                <tr>
                  <td class="center num">${log.id}</td>
                  <td class="center num">${escapeHtml(log.operatorManualDateFA || log.date)}</td>
                  <td class="center">R${log.reactorNum} / B${log.batchNum}</td>
                  <td class="center num">${escapeHtml(log.inspectionTime || '-')}</td>
                  <td class="center num">${alc > 0 ? formatNum(alc) : '-'}</td>
                  <td class="center num">${alcDeg > 0 ? `${alcDeg}°` : '-'}</td>
                  <td class="center num">${acid > 0 ? formatNum(acid) : '-'}</td>
                  <td class="center num">${acidNum > 0 ? acidNum : '-'}</td>
                  <td class="center num">${press}</td>
                  <td class="center num">${temp}°</td>
                  <td class="center num">${log.refluxAmount || '-'}</td>
                  <td class="center num" style="color: #047857;">${prod > 0 ? formatNum(prod) : '-'}</td>
                  <td class="center num">${prodDeg > 0 ? `${prodDeg}°` : '-'}</td>
                  <td class="center num">${water > 0 ? formatNum(water) : '-'}</td>
                  <td style="text-align: right;">${escapeHtml(desc)}</td>
                </tr>`;
                })
                .join('')}
            </tbody>
          </table>`
    }
  `;
};

const SECTION_TITLES: Record<ExcelWordSectionType, string> = {
  all: 'گزارش جامع کامل صفحه تحلیل‌های اکسل (جداول و نمودارهای تمام ۷ شیت)',
  tahmasbi: 'گزارش خلاصه وضعیت و راندمان تولید (Tahmasbi Report)',
  monthly: 'گزارش روند تولید روزانه و تجمعی در ماه',
  stability: 'گزارش پایداری کیفی سیستم در بازه‌های خلوص',
  breakdown: 'گزارش تحلیل توقفات و قابلیت اطمینان خط تولید',
  reactors: 'گزارش مقایسه حجم تولید رآکتورهای ۳، ۴ و ۳۶',
  massBalance: 'گزارش موازنه جرم و بازده شیمیایی (استریفیکاسیون)',
  rawDatabase: 'گزارش سوابق پایگاه داده جامع لاگ‌های تولید',
};

/**
 * تولید و دانلود فایل MHTML (.doc) استاندارد مایکروسافت ورد با پشتیبانی کامل از تصاویر نمودارها
 */
const downloadWordMhtmlDocument = (
  title: string,
  bodyContent: string,
  charts: RenderedWordChart[],
  meta: ExcelFullExportMeta,
  isLandscape: boolean = false
) => {
  const dateStr = meta.reportDateShamsi || getCurrentDateTimeShamsi();
  const boundary = '----=_NextPart_HalalSazan_Word_Report';

  const htmlPart = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page {
      size: A4 ${isLandscape ? 'landscape' : 'portrait'};
      margin: 1.5cm 1.3cm 1.5cm 1.3cm;
      mso-page-orientation: ${isLandscape ? 'landscape' : 'portrait'};
    }
    body {
      font-family: 'B Nazanin', 'Vazirmatn', Tahoma, Arial, sans-serif;
      direction: rtl;
      text-align: right;
      color: #0f172a;
      line-height: 1.5;
      margin: 0;
      padding: 0;
    }
    .header-box {
      border: 2px solid #0284c7;
      background: #f8fafc;
      padding: 14px 18px;
      margin-bottom: 18px;
    }
    .company-name {
      font-size: 15pt;
      font-weight: bold;
      color: #0369a1;
      text-align: center;
      margin-bottom: 4px;
    }
    .report-heading {
      font-size: 13pt;
      font-weight: bold;
      color: #0f172a;
      text-align: center;
      margin-bottom: 10px;
      border-bottom: 1px dashed #cbd5e1;
      padding-bottom: 8px;
    }
    .meta-grid {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5pt;
    }
    .meta-grid td {
      padding: 3px 6px;
    }
    .meta-label {
      color: #475569;
      font-weight: bold;
      width: 16%;
    }
    .meta-value {
      color: #0f172a;
      font-weight: bold;
      width: 34%;
    }
    .section-banner {
      font-size: 12.5pt;
      font-weight: bold;
      color: #ffffff;
      background-color: #0f172a;
      border-right: 6px solid #f59e0b;
      padding: 8px 14px;
      margin: 16px 0 12px 0;
    }
    .sub-title {
      font-size: 10.5pt;
      font-weight: bold;
      color: #0f172a;
      background: #f1f5f9;
      border-right: 4px solid #0284c7;
      padding: 5px 10px;
      margin: 14px 0 8px 0;
    }
    .chart-box {
      border: 1px solid #cbd5e1;
      background: #ffffff;
      padding: 10px 12px;
      margin: 12px 0 16px 0;
      page-break-inside: avoid;
    }
    .chart-title {
      font-size: 10.5pt;
      font-weight: bold;
      color: #0369a1;
      text-align: center;
      margin-bottom: 2px;
    }
    .chart-subtitle {
      font-size: 8.5pt;
      color: #64748b;
      text-align: center;
      margin-bottom: 6px;
    }
    .kpi-table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 6px;
      margin-bottom: 12px;
    }
    .kpi-cell {
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      padding: 8px 10px;
      text-align: center;
    }
    .kpi-title {
      font-size: 9pt;
      font-weight: bold;
      color: #475569;
    }
    .kpi-value {
      font-size: 13pt;
      font-weight: bold;
      font-family: Tahoma, Arial, sans-serif;
      margin: 4px 0;
    }
    .kpi-sub {
      font-size: 8pt;
      color: #64748b;
    }
    .formula-box {
      border: 1px solid #c7d2fe;
      background: #eef2ff;
      padding: 10px 14px;
      text-align: center;
      margin-bottom: 12px;
    }
    .report-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5pt;
      margin-bottom: 14px;
    }
    .report-table th {
      background-color: #1e293b;
      color: #ffffff;
      padding: 7px 8px;
      border: 1px solid #0f172a;
      text-align: center;
      font-weight: bold;
    }
    .report-table td {
      padding: 5.5px 8px;
      border: 1px solid #cbd5e1;
    }
    .report-table tbody tr:nth-child(even) {
      background-color: #f8fafc;
    }
    .compact-table {
      font-size: 8pt;
    }
    .compact-table th, .compact-table td {
      padding: 4px 4px;
    }
    .center { text-align: center; }
    .bold { font-weight: bold; }
    .muted { color: #64748b; }
    .num { font-family: Tahoma, 'Courier New', monospace; font-weight: bold; }
    .empty-msg {
      font-size: 9.5pt;
      color: #64748b;
      padding: 10px;
      background: #f8fafc;
      border: 1px dashed #cbd5e1;
      text-align: center;
    }
    .footer-note {
      margin-top: 22px;
      border-top: 1px solid #cbd5e1;
      padding-top: 8px;
      font-size: 8.5pt;
      color: #64748b;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="header-box">
    <div class="company-name">شرکت صنایع شیمیایی حلال سازان طهماسبی</div>
    <div class="report-heading">${escapeHtml(title)}</div>
    <table class="meta-grid">
      <tr>
        <td class="meta-label">شماره رآکتور:</td>
        <td class="meta-value">${escapeHtml(meta.reactorTitle)}</td>
        <td class="meta-label">سال تولیدی:</td>
        <td class="meta-value">${meta.year}</td>
      </tr>
      <tr>
        <td class="meta-label">ماه‌های منتخب:</td>
        <td class="meta-value">${escapeHtml(meta.monthsText)}</td>
        <td class="meta-label">بچ‌های منتخب:</td>
        <td class="meta-value">${escapeHtml(meta.batchesText)}</td>
      </tr>
      <tr>
        <td class="meta-label">بازه تاریخ:</td>
        <td class="meta-value">${escapeHtml(meta.dateRangeText || 'تمامی روزهای موجود')}</td>
        <td class="meta-label">منبع داده:</td>
        <td class="meta-value">${escapeHtml(meta.dataSourceLabel || 'دیتابیس سرور (Live SQL)')}</td>
      </tr>
      <tr>
        <td class="meta-label">زمان صدور گزارش:</td>
        <td class="meta-value" colspan="3">${escapeHtml(dateStr)}</td>
      </tr>
    </table>
  </div>

  ${bodyContent}

  <div class="footer-note">
    این گزارش به صورت خودکار توسط سامانه پایش و کنترل فرآیند خط تولید اتیل استات (داشبورد حلال سازان) صادر گردیده است.
  </div>
</body>
</html>`;

  const mhtmlParts: string[] = [
    'MIME-Version: 1.0',
    `Content-Type: multipart/related; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="utf-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    htmlPart,
  ];

  for (const ch of charts) {
    mhtmlParts.push(
      '',
      `--${boundary}`,
      'Content-Type: image/png',
      'Content-Transfer-Encoding: base64',
      `Content-Location: ${chartLocation(ch.id)}`,
      '',
      wrapBase64(ch.base64Png)
    );
  }

  mhtmlParts.push('', `--${boundary}--`, '');

  const mhtmlContent = mhtmlParts.join('\r\n');
  const blob = new Blob([mhtmlContent], {
    type: 'application/msword;charset=utf-8',
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeReactor = meta.reactorTitle.replace(/\s+/g, '_');
  link.download = `${title}_${meta.year}_${safeReactor}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * صدور خروجی رسمی مایکروسافت ورد (.doc) شامل جداول و تمام نمودارها برای هر بخش یا کل صفحه
 */
export const exportExcelReportToWord = (
  section: ExcelWordSectionType,
  data: ExcelFullExportData,
  meta: ExcelFullExportMeta
) => {
  const title = SECTION_TITLES[section];
  const isLandscape = section === 'rawDatabase';
  const charts: RenderedWordChart[] = [];
  const parts: string[] = [];

  if ((section === 'all' || section === 'tahmasbi') && data.tahmasbi) {
    parts.push(buildTahmasbiSectionHtml(data.tahmasbi, charts));
  }
  if ((section === 'all' || section === 'monthly') && data.monthly) {
    parts.push(buildMonthlySectionHtml(data.monthly, charts));
  }
  if ((section === 'all' || section === 'stability') && data.stability) {
    parts.push(buildStabilitySectionHtml(data.stability, charts));
  }
  if ((section === 'all' || section === 'breakdown') && data.breakdown) {
    parts.push(buildBreakdownSectionHtml(data.breakdown, charts));
  }
  if ((section === 'all' || section === 'reactors') && data.reactors) {
    parts.push(buildReactorsSectionHtml(data.reactors, charts));
  }
  if ((section === 'all' || section === 'massBalance') && data.massBalance) {
    parts.push(buildMassBalanceSectionHtml(data.massBalance));
  }
  if ((section === 'all' || section === 'rawDatabase') && data.rawLogs) {
    parts.push(buildRawLogsSectionHtml(data.rawLogs, data.rawLogsTotalCount));
  }

  const bodyContent = parts.join('<br style="page-break-before: always;" />');
  downloadWordMhtmlDocument(title, bodyContent, charts, meta, isLandscape);
};

/**
 * صدور خروجی ورد اختصاصی برای یک نمودار تکی به همراه جدول داده‌های مرتبط آن
 */
export const exportSingleChartToWord = (
  chartKey: SingleChartExportKey,
  data: ExcelFullExportData,
  meta: ExcelFullExportMeta
) => {
  const charts: RenderedWordChart[] = [];
  let title = 'گزارش نمودار تحلیلی';
  let bodyHtml = '';

  switch (chartKey) {
    case 'tahmasbiGauges':
      if (data.tahmasbi) {
        const ch = renderTahmasbiGaugesChart(data.tahmasbi);
        charts.push(ch);
        title = ch.title;
        bodyHtml = buildChartBlockHtml(ch);
      }
      break;
    case 'monthlyProduction':
      if (data.monthly) {
        const ch = renderMonthlyProductionChart(data.monthly);
        charts.push(ch);
        title = ch.title;
        bodyHtml = buildChartBlockHtml(ch);
      }
      break;
    case 'qualityVolume':
      if (data.stability) {
        const ch = renderQualityVolumeChart(data.stability);
        charts.push(ch);
        title = ch.title;
        bodyHtml = buildChartBlockHtml(ch);
      }
      break;
    case 'qualityHours':
      if (data.stability) {
        const ch = renderQualityHoursChart(data.stability);
        charts.push(ch);
        title = ch.title;
        bodyHtml = buildChartBlockHtml(ch);
      }
      break;
    case 'breakdownMonthly':
      if (data.breakdown) {
        const ch = renderBreakdownMonthlyChart(data.breakdown);
        charts.push(ch);
        title = ch.title;
        bodyHtml = buildChartBlockHtml(ch);
      }
      break;
    case 'breakdownReasons':
      if (data.breakdown) {
        const ch = renderStopReasonsChart(data.breakdown);
        charts.push(ch);
        title = ch.title;
        bodyHtml =
          buildChartBlockHtml(ch) +
          `<div class="sub-title">جدول سهم زمانی دلایل توقفات</div>
           <table class="report-table">
             <thead><tr><th>ردیف</th><th>دلیل توقف</th><th>مدت (ساعت)</th><th>درصد</th></tr></thead>
             <tbody>
               ${(data.breakdown.stopReasons ?? [])
                 .map(
                   (r, i) =>
                     `<tr><td class="center">${i + 1}</td><td class="bold">${escapeHtml(r.reason)}</td><td class="center num">${formatNum(r.hours, 2)} h</td><td class="center num bold">${formatNum(r.percent, 2)}%</td></tr>`
                 )
                 .join('')}
             </tbody>
           </table>`;
      }
      break;
    case 'breakdownOccurrence':
      if (data.breakdown) {
        const ch = renderOccurrencePieChart(data.breakdown);
        charts.push(ch);
        title = ch.title;
        bodyHtml =
          buildChartBlockHtml(ch) +
          `<div class="sub-title">جدول تفکیک نوع وقوع توقفات</div>
           <table class="report-table">
             <thead><tr><th>ردیف</th><th>نوع وقوع</th><th>مدت (ساعت)</th><th>درصد</th></tr></thead>
             <tbody>
               ${(data.breakdown.occurrenceTypes ?? [])
                 .map(
                   (o, i) =>
                     `<tr><td class="center">${i + 1}</td><td class="bold">${escapeHtml(o.occurrenceName)}</td><td class="center num">${formatNum(o.hours, 2)} h</td><td class="center num bold">${formatNum(o.percent, 2)}%</td></tr>`
                 )
                 .join('')}
             </tbody>
           </table>`;
      }
      break;
    case 'breakdownProdStop':
      if (data.breakdown) {
        const ch = renderProdStopShareChart(data.breakdown);
        charts.push(ch);
        title = ch.title;
        const tot = (data.breakdown.productionHours || 0) + (data.breakdown.totalStopHours || 0) || 1;
        bodyHtml =
          buildChartBlockHtml(ch) +
          `<div class="sub-title">جدول سهم ساعات تولید و توقفات</div>
           <table class="report-table">
             <thead><tr><th>عنوان</th><th>ساعات (h)</th><th>سهم درصدی</th></tr></thead>
             <tbody>
               <tr><td class="bold">مجموع ساعات تولید</td><td class="center num">${formatNum(data.breakdown.productionHours, 2)} h</td><td class="center num bold">${((data.breakdown.productionHours / tot) * 100).toFixed(2)}%</td></tr>
               <tr><td class="bold">مجموع ساعات توقفات</td><td class="center num">${formatNum(data.breakdown.totalStopHours, 2)} h</td><td class="center num bold">${((data.breakdown.totalStopHours / tot) * 100).toFixed(2)}%</td></tr>
             </tbody>
           </table>`;
      }
      break;
    case 'reactorComparison':
      if (data.reactors) {
        const ch = renderReactorComparisonChart(data.reactors);
        charts.push(ch);
        title = ch.title;
        bodyHtml = buildChartBlockHtml(ch);
      }
      break;
  }

  if (charts.length === 0) return;
  downloadWordMhtmlDocument(title, bodyHtml, charts, meta, false);
};
