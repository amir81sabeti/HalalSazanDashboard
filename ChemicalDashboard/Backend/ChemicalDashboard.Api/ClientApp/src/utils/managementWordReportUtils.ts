// ---------------------------------------------------------------------------
// موتور ساخت گزارش رسمی و سازمانی Word (A4 Landscape - B Titr & B Nazanin)
// منطبق ۱۰۰٪ با قالب رسمی شرکت حلال‌سازان شرق (جلد، شناسنامه پروژه، ۶+۱ بخش و ۱۶ نمودار ECharts)
// استفاده از ساختار استاندارد MHTML مایکروسافت ورد (تصاویر file:/// + هدر/فوتر مجزا)
// ---------------------------------------------------------------------------
import {
  RenderedWordChart,
  renderBreakdownMonthlyChart,
  renderProdStopShareChart,
  renderOccurrencePieChart,
  renderStopReasonsChart,
  renderStopReasonsByTypeChart,
  renderQualityVolumeChart,
  renderQualityHoursChart,
} from '@/utils/excelWordChartRenderer';
import {
  ManagementReportInput,
  StopMatrixTable,
  buildPeriodTitle,
  generateManagementReportNarrative,
  getProductSpeedLh,
  toFaDigits,
  fmtFaNum,
  fmtHoursHMM,
  fmtDaysAndHours,
  PERSIAN_MONTH_NAMES,
} from '@/utils/managementReportNarrative';
import { TahmasbiSummaryData, QualityStabilityBracket } from '@/services/data/excelReportData';

const escapeHtml = (value: string | number | undefined | null): string => {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
};

const wrapBase64 = (b64: string): string => {
  const chunks: string[] = [];
  for (let i = 0; i < b64.length; i += 76) {
    chunks.push(b64.slice(i, i + 76));
  }
  return chunks.join('\r\n');
};

const CHART_BASE_URI = 'file:///C:/halalsazan_mgt_report';
const chartUri = (id: string) => `${CHART_BASE_URI}/${id}.png`;
const HEADER_FILE_URI = `${CHART_BASE_URI}/header.htm`;

/** استخراج تاریخ روز شمسی و ماه/سال شمسی جاری */
const getTodayShamsiParts = (): { fullDate: string; monthYear: string } => {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value ?? '۱۴۰۵';
    const mRaw = parts.find((p) => p.type === 'month')?.value ?? '۱';
    const d = parts.find((p) => p.type === 'day')?.value ?? '۱';
    const mNum = Number(mRaw.replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch))));
    const mPad = toFaDigits(String(mNum).padStart(2, '0'));
    const dNum = Number(d.replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch))));
    const dPad = toFaDigits(String(dNum).padStart(2, '0'));
    const monthName = PERSIAN_MONTH_NAMES[mNum] ?? mRaw;
    return {
      fullDate: `${y}/${mPad}/${dPad}`,
      monthYear: `${monthName} ماه ${y}`,
    };
  } catch {
    return { fullDate: '۱۴۰۵/۰۱/۰۱', monthYear: 'فروردین ماه ۱۴۰۵' };
  }
};

const chartImgHtml = (ch: RenderedWordChart, widthPx: number, heightPx: number): string =>
  `<div class="chart-box">
     <img src="${chartUri(ch.id)}" width="${widthPx}" height="${heightPx}" style="width:${widthPx}px; height:${heightPx}px; display:block; margin:0 auto;" alt="${escapeHtml(ch.title)}" />
   </div>`;

const chartPairHtml = (leftCh: RenderedWordChart, rightCh: RenderedWordChart): string =>
  `<table class="chart-pair-table" cellspacing="0" cellpadding="0">
     <tr>
       <td style="width:50%; padding:4pt; text-align:center; vertical-align:middle; border:none;">
         ${chartImgHtml(leftCh, 430, 178)}
       </td>
       <td style="width:50%; padding:4pt; text-align:center; vertical-align:middle; border:none;">
         ${chartImgHtml(rightCh, 430, 178)}
       </td>
     </tr>
   </table>`;

/** جدول ماتریس ۲×۷ علل توقف */
const buildStopMatrixHtml = (m: StopMatrixTable): string => {
  const renderRow = (label: string, row: StopMatrixTable['total'], isBold = false) =>
    `<tr class="${isBold ? 'total-row' : ''}">
       <td class="label-cell">${escapeHtml(label)}</td>
       ${m.reasons
         .map((r) => {
           const c = row[r];
           return `<td class="num-cell">${c.hours > 0 ? fmtHoursHMM(c.hours) : '۰'}</td>
                   <td class="num-cell">${c.percent > 0 ? `${fmtFaNum(c.percent, 0)}٪` : '۰٪'}</td>`;
         })
         .join('')}
     </tr>`;

  return `
    <table class="corp-table compact-table" cellspacing="0" cellpadding="0">
      <thead>
        <tr>
          <th colspan="15" class="reactor-banner">${escapeHtml(m.reactorLabel)}</th>
        </tr>
        <tr>
          <th rowspan="2" style="width:10%;">دسته توقف / دوره</th>
          ${m.reasons.map((r) => `<th colspan="2">${escapeHtml(r)}</th>`).join('')}
        </tr>
        <tr>
          ${m.reasons.map(() => `<th>زمان</th><th>درصد</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${renderRow('حین تولید', m.inProcess)}
        ${renderRow('بین تولید', m.between)}
        ${renderRow('کل تولید', m.total, true)}
      </tbody>
    </table>
  `;
};

/** جدول وضعیت تزریق و محصول‌گیری یک رآکتور (بخش ۵) */
const buildInjectionTableHtml = (reactorNum: 3 | 4, t: TahmasbiSummaryData): string => {
  const net = t.netProductionHours || 1;
  const acidPct = (t.acidInjectHours / net) * 100;
  const alcPct = (t.alcoholInjectHours / net) * 100;
  const prodPct = (t.productHours / net) * 100;
  const waterPct = (t.waterDrainHours / net) * 100;

  const acidRate = t.acidInjectHours > 0 ? t.inputAcidLiter / t.acidInjectHours : 0;
  const alcRate = t.alcoholInjectHours > 0 ? t.inputAlcoholLiter / t.alcoholInjectHours : 0;
  const prodRate = t.productHours > 0 ? t.outputAzeotropeLiter / t.productHours : 0;
  const waterRate = t.waterDrainHours > 0 ? t.outputWaterLiter / t.waterDrainHours : 0;

  return `
    <table class="corp-table" cellspacing="0" cellpadding="0">
      <thead>
        <tr>
          <th colspan="5" class="reactor-banner">وضعیت تزریق مواد اولیه و محصول‌گیری در رآکتور ${toFaDigits(reactorNum)}</th>
        </tr>
        <tr>
          <th style="width:38%;">شرح شاخص</th>
          <th>تزریق اسید</th>
          <th>تزریق الکل</th>
          <th>محصول‌گیری</th>
          <th>آبگیری</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="label-cell">مجموع مدت زمان ورودی و خروجی مواد اولیه / محصولات (ساعت)</td>
          <td class="num-cell">${fmtHoursHMM(t.acidInjectHours)}</td>
          <td class="num-cell">${fmtHoursHMM(t.alcoholInjectHours)}</td>
          <td class="num-cell">${fmtHoursHMM(t.productHours)}</td>
          <td class="num-cell">${fmtHoursHMM(t.waterDrainHours)}</td>
        </tr>
        <tr>
          <td class="label-cell">میزان مواد اولیه ورودی و محصولات خروجی (لیتر / کیلوگرم)</td>
          <td class="num-cell">${fmtFaNum(t.inputAcidLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(t.inputAlcoholLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(t.outputAzeotropeLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(t.outputWaterLiter, 0)}</td>
        </tr>
        <tr>
          <td class="label-cell">درصد از مجموع زمان خالص تولیدی</td>
          <td class="num-cell">${fmtFaNum(acidPct, 1)}٪</td>
          <td class="num-cell">${fmtFaNum(alcPct, 1)}٪</td>
          <td class="num-cell">${fmtFaNum(prodPct, 1)}٪</td>
          <td class="num-cell">${fmtFaNum(waterPct, 1)}٪</td>
        </tr>
        <tr class="total-row">
          <td class="label-cell">میانگین سرعت ورودی و خروجی (لیتر بر ساعت)</td>
          <td class="num-cell">${fmtFaNum(acidRate, 0)}</td>
          <td class="num-cell">${fmtFaNum(alcRate, 0)}</td>
          <td class="num-cell">${fmtFaNum(prodRate, 0)}</td>
          <td class="num-cell">${fmtFaNum(waterRate, 0)}</td>
        </tr>
      </tbody>
    </table>
  `;
};

/** جدول ۶ ستونه پایداری کیفی (بخش ۶) */
const buildQualityTableHtml = (reactorNum: 3 | 4, brackets: QualityStabilityBracket[]): string => {
  const labels: Record<number, string> = {
    0: 'کمتر از ۷۵',
    1: 'بین ۷۵ تا ۷۹',
    2: 'بین ۸۰ تا ۸۴',
    3: 'بین ۸۵ تا ۹۰',
    4: '۹۰ و بالاتر از آن',
  };
  const totalHours = brackets.reduce((s, b) => s + (b.hours || 0), 0);
  const totalVol = brackets.reduce((s, b) => s + (b.volumeLiter || 0), 0);

  return `
    <table class="corp-table" cellspacing="0" cellpadding="0">
      <thead>
        <tr>
          <th colspan="6" class="reactor-banner">رآکتور ${toFaDigits(reactorNum)}</th>
        </tr>
        <tr>
          <th>درجه آزئوتروپ</th>
          <th>میزان ساعت آزئوتروپ</th>
          <th>درصد زمانی</th>
          <th>درجه آزئوتروپ</th>
          <th>میزان آزئوتروپ خروجی (لیتر)</th>
          <th>درصد حجمی</th>
        </tr>
      </thead>
      <tbody>
        ${[0, 1, 2, 3, 4]
          .map((code) => {
            const b = brackets.find((x) => x.code === code);
            return `<tr>
              <td class="label-cell">${labels[code]}</td>
              <td class="num-cell">${fmtHoursHMM(b?.hours ?? 0)}</td>
              <td class="num-cell">${fmtFaNum(b?.hoursPercent ?? 0, 2)}٪</td>
              <td class="label-cell">${labels[code]}</td>
              <td class="num-cell">${fmtFaNum(b?.volumeLiter ?? 0, 0)}</td>
              <td class="num-cell">${fmtFaNum(b?.volumePercent ?? 0, 2)}٪</td>
            </tr>`;
          })
          .join('')}
        <tr class="total-row">
          <td class="label-cell">جمع کل</td>
          <td class="num-cell">${fmtHoursHMM(totalHours)}</td>
          <td class="num-cell">۱۰۰٪</td>
          <td class="label-cell">جمع کل</td>
          <td class="num-cell">${fmtFaNum(totalVol, 0)}</td>
          <td class="num-cell">۱۰۰٪</td>
        </tr>
      </tbody>
    </table>
  `;
};

const renderBulletsHtml = (bullets: string[]): string =>
  `<ul class="corp-list">${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`;

/**
 * تابع اصلی ۱ کلیکی تولید و دانلود گزارش رسمی تحلیلی مدیریت (Word)
 */
export const exportManagementWordReport = (input: ManagementReportInput): void => {
  const { r3, r4, year, selectedMonths, selectedBatchNumbers } = input;
  const t3 = r3.tahmasbi;
  const t4 = r4.tahmasbi;
  const b3 = r3.breakdown;
  const b4 = r4.breakdown;

  const { coverTitle, headerTitle, periodPhrase } = buildPeriodTitle(year, selectedMonths, selectedBatchNumbers);
  const today = getTodayShamsiParts();
  const narrative = generateManagementReportNarrative(input);

  // --- رندر تمام ۱۶ نمودار از ECharts با کیفیت چاپ (2x PNG) ---
  const charts: RenderedWordChart[] = [];
  const pushChart = (ch: RenderedWordChart, uniqueId: string): RenderedWordChart => {
    const cloned: RenderedWordChart = { ...ch, id: uniqueId };
    charts.push(cloned);
    return cloned;
  };

  const toReasonArr = (row: StopMatrixTable['total']) =>
    Object.entries(row).map(([reason, c]) => ({ reason, hours: c.hours, percent: c.percent }));

  // ۶ نمودار توقف رآکتور ۳
  const c1 = pushChart(renderBreakdownMonthlyChart(b3), 'mgt_c01_r3_monthly');
  const c2 = pushChart(renderProdStopShareChart(b3), 'mgt_c02_r3_prodstop');
  const c3 = pushChart(renderOccurrencePieChart(b3), 'mgt_c03_r3_occ');
  const c4 = pushChart(renderStopReasonsChart(b3), 'mgt_c04_r3_totalreasons');
  const c5 = pushChart(
    renderStopReasonsByTypeChart(toReasonArr(narrative.matrixR3.inProcess), 'mgt_c05_r3_inproc', 'سهم زمانی دلایل توقفات در حین تولید (رآکتور ۳)'),
    'mgt_c05_r3_inproc'
  );
  const c6 = pushChart(
    renderStopReasonsByTypeChart(toReasonArr(narrative.matrixR3.between), 'mgt_c06_r3_between', 'سهم زمانی دلایل توقفات در بین تولید (رآکتور ۳)'),
    'mgt_c06_r3_between'
  );

  // ۶ نمودار توقف رآکتور ۴
  const c7 = pushChart(renderBreakdownMonthlyChart(b4), 'mgt_c07_r4_monthly');
  const c8 = pushChart(renderProdStopShareChart(b4), 'mgt_c08_r4_prodstop');
  const c9 = pushChart(renderOccurrencePieChart(b4), 'mgt_c09_r4_occ');
  const c10 = pushChart(renderStopReasonsChart(b4), 'mgt_c10_r4_totalreasons');
  const c11 = pushChart(
    renderStopReasonsByTypeChart(toReasonArr(narrative.matrixR4.inProcess), 'mgt_c11_r4_inproc', 'سهم زمانی دلایل توقفات در حین تولید (رآکتور ۴)'),
    'mgt_c11_r4_inproc'
  );
  const c12 = pushChart(
    renderStopReasonsByTypeChart(toReasonArr(narrative.matrixR4.between), 'mgt_c12_r4_between', 'سهم زمانی دلایل توقفات در بین تولید (رآکتور ۴)'),
    'mgt_c12_r4_between'
  );

  // ۴ نمودار پایداری کیفی (رآکتور ۳ و ۴)
  const c13 = pushChart(renderQualityVolumeChart(r3.stability), 'mgt_c13_r3_qvol');
  const c14 = pushChart(renderQualityHoursChart(r3.stability), 'mgt_c14_r3_qhrs');
  const c15 = pushChart(renderQualityHoursChart(r4.stability), 'mgt_c15_r4_qhrs');
  const c16 = pushChart(renderQualityVolumeChart(r4.stability), 'mgt_c16_r4_qvol');

  // --- مقادیر جدول‌های بخش ۱، ۲، ۳، ۴ ---
  const totalVol = (t3.outputAzeotropeLiter || 0) + (t4.outputAzeotropeLiter || 0);
  const share3 = totalVol > 0 ? (t3.outputAzeotropeLiter / totalVol) * 100 : 0;
  const share4 = totalVol > 0 ? (t4.outputAzeotropeLiter / totalVol) * 100 : 0;
  const avgDegTotal =
    totalVol > 0
      ? (t3.outputAzeotropeLiter * t3.avgAzeotropeDegree + t4.outputAzeotropeLiter * t4.avgAzeotropeDegree) / totalVol
      : 0;

  const stopTot3 = b3.totalStopHours > 0 ? b3.totalStopHours : t3.stopHours;
  const stopTot4 = b4.totalStopHours > 0 ? b4.totalStopHours : t4.stopHours;
  const avail3 = t3.netProductionHours + stopTot3;
  const avail4 = t4.netProductionHours + stopTot4;
  const availTot = avail3 + avail4;
  const netTot = t3.netProductionHours + t4.netProductionHours;
  const prodPct3 = avail3 > 0 ? (t3.netProductionHours / avail3) * 100 : 0;
  const prodPct4 = avail4 > 0 ? (t4.netProductionHours / avail4) * 100 : 0;
  const prodPctTot = availTot > 0 ? (netTot / availTot) * 100 : 0;

  const spd3 = getProductSpeedLh(t3);
  const spd4 = getProductSpeedLh(t4);
  const spdAvg = t3.productHours + t4.productHours > 0 ? totalVol / (t3.productHours + t4.productHours) : 0;

  const bc3 = t3.batchCount || 0;
  const bc4 = t4.batchCount || 0;
  const bcTot = bc3 + bc4;
  const avgB3 = bc3 > 0 ? t3.netProductionHours / bc3 : 0;
  const avgB4 = bc4 > 0 ? t4.netProductionHours / bc4 : 0;
  const avgBTot = bcTot > 0 ? netTot / bcTot : 0;

  const stopTotAll = stopTot3 + stopTot4;
  const stopPct3 = avail3 > 0 ? (stopTot3 / avail3) * 100 : 0;
  const stopPct4 = avail4 > 0 ? (stopTot4 / avail4) * 100 : 0;
  const stopPctAll = availTot > 0 ? (stopTotAll / availTot) * 100 : 0;

  const totalAlc = (t3.inputAlcoholLiter || 0) + (t4.inputAlcoholLiter || 0);
  const avgAlcDeg =
    totalAlc > 0
      ? (t3.inputAlcoholLiter * t3.avgAlcoholDegree + t4.inputAlcoholLiter * t4.avgAlcoholDegree) / totalAlc
      : 0;

  // برچسب دوره روی جلد و فوتر دقیقاً بر اساس فیلتر انتخابی کاربر (نه سال جاری سیستم!)
  const footerPeriodLabel = `عملکرد ${periodPhrase}`;

  // --- صفحه ۱: جلد دقیقاً مطابق تصویر مرجع اول (جدول تمام‌صفحه جهت وسط‌چین دقیق در Word) ---
  const coverPageHtml = `
    <table style="width:100%; border-collapse:collapse; border:2pt solid #1b365d;" cellspacing="0" cellpadding="0">
      <tr>
        <td style="padding:14pt 18pt 0 18pt; text-align:left; font-family:'B Nazanin', Tahoma, sans-serif; font-size:13pt; font-weight:bold; color:#1b365d; border:none;">
          ${escapeHtml(footerPeriodLabel)}
        </td>
      </tr>
      <tr>
        <td style="height:415pt; text-align:center; vertical-align:middle; border:none; padding:20pt;">
          <div style="font-family:'B Titr', 'BTitrBold', Tahoma, sans-serif; font-size:30pt; font-weight:bold; color:#000000; line-height:1.8;">
            ${escapeHtml(coverTitle)}
          </div>
          <div style="height:18pt;">&nbsp;</div>
          <div style="font-family:'B Titr', 'BTitrBold', Tahoma, sans-serif; font-size:28pt; font-weight:bold; color:#1b365d; line-height:1.8;">
            شرکت حلال سازان شرق
          </div>
        </td>
      </tr>
    </table>
  `;

  // --- صفحه ۲: شناسنامه پروژه دقیقاً مطابق تصویر مرجع دوم ---
  const identityPageHtml = `
    <br style="page-break-before: always;" />
    <div style="padding:18pt 12pt 0 12pt;">
      <div style="font-family:'B Titr', 'BTitrBold', Tahoma, sans-serif; font-size:20pt; font-weight:bold; color:#000000; margin-bottom:26pt;">
        شناسنامه پروژه:
      </div>
      <table class="identity-table" cellspacing="0" cellpadding="0">
        <tbody>
          <tr><td class="id-label">کارفرما:</td><td class="id-value">شرکت حلال سازان شرق</td></tr>
          <tr><td class="id-label">تصویب کننده:</td><td class="id-value">آقای مهندس علیانی</td></tr>
          <tr><td class="id-label">تایید کننده:</td><td class="id-value">آقای مهندس شریعتمدار</td></tr>
          <tr><td class="id-label">تهیه کننده:</td><td class="id-value">آقای مهندس امیرحسین ثابتی</td></tr>
          <tr><td class="id-label">تاریخ تهیه:</td><td class="id-value">${escapeHtml(today.fullDate)}</td></tr>
        </tbody>
      </table>
    </div>
  `;

  const section1Html = `
    <br style="page-break-before: always;" />
    <div class="section-heading">۱. میزان تولید:</div>
    <p class="body-text">جدول زیر میزان تولید و همچنین میانگین درجه آزئوتروپ تولیدشده را به تفکیک در رآکتورهای ۳ و ۴ در ${escapeHtml(periodPhrase)} نشان می‌دهد:</p>
    <table class="corp-table" cellspacing="0" cellpadding="0">
      <thead>
        <tr>
          <th style="width:28%;">شرح</th>
          <th>درجه آزئوتروپ</th>
          <th>میزان آزئوتروپ (لیتر)</th>
          <th>درصد از کل</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="label-cell">رآکتور ۳</td>
          <td class="num-cell">${fmtFaNum(t3.avgAzeotropeDegree, 1)}</td>
          <td class="num-cell">${fmtFaNum(t3.outputAzeotropeLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(share3, 2)}٪</td>
        </tr>
        <tr>
          <td class="label-cell">رآکتور ۴</td>
          <td class="num-cell">${fmtFaNum(t4.avgAzeotropeDegree, 1)}</td>
          <td class="num-cell">${fmtFaNum(t4.outputAzeotropeLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(share4, 2)}٪</td>
        </tr>
        <tr class="total-row">
          <td class="label-cell">مجموع / میانگین</td>
          <td class="num-cell">${fmtFaNum(avgDegTotal, 1)}</td>
          <td class="num-cell">${fmtFaNum(totalVol, 0)}</td>
          <td class="num-cell">۱۰۰٪</td>
        </tr>
      </tbody>
    </table>
    <div class="analysis-box">${escapeHtml(narrative.sec1ProductionText)}</div>

    <p class="body-text" style="margin-top:14pt;">در جدول زیر زمان خالص تولید در هر رآکتور و میانگین تولید در هر ساعت (بر مبنای ساعات محصول‌گیری) نشان داده شده است:</p>
    <table class="corp-table" cellspacing="0" cellpadding="0">
      <thead>
        <tr>
          <th style="width:24%;">شرح</th>
          <th>زمان خالص تولید (ساعت)</th>
          <th>درصد از ساعات در دسترس</th>
          <th>میزان تولید (لیتر)</th>
          <th>میانگین تولید در ساعت (لیتر/ساعت)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="label-cell">رآکتور ۳</td>
          <td class="num-cell">${fmtHoursHMM(t3.netProductionHours)}</td>
          <td class="num-cell">${fmtFaNum(prodPct3, 2)}٪</td>
          <td class="num-cell">${fmtFaNum(t3.outputAzeotropeLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(spd3, 0)}</td>
        </tr>
        <tr>
          <td class="label-cell">رآکتور ۴</td>
          <td class="num-cell">${fmtHoursHMM(t4.netProductionHours)}</td>
          <td class="num-cell">${fmtFaNum(prodPct4, 2)}٪</td>
          <td class="num-cell">${fmtFaNum(t4.outputAzeotropeLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(spd4, 0)}</td>
        </tr>
        <tr class="total-row">
          <td class="label-cell">مجموع / میانگین</td>
          <td class="num-cell">${fmtHoursHMM(netTot)}</td>
          <td class="num-cell">${fmtFaNum(prodPctTot, 2)}٪</td>
          <td class="num-cell">${fmtFaNum(totalVol, 0)}</td>
          <td class="num-cell">${fmtFaNum(spdAvg, 0)}</td>
        </tr>
      </tbody>
    </table>
    <div class="analysis-box">${escapeHtml(narrative.sec1SpeedText)}</div>
  `;

  const section2Html = `
    <br style="page-break-before: always;" />
    <div class="section-heading">۲. تعداد بچ‌های تولیدی و مدت زمان ماندگاری بچ‌ها:</div>
    <p class="body-text">جدول زیر تعداد بچ‌های تولیدشده، زمان خالص تولید و میانگین زمان ماندگاری هر بچ را به تفکیک رآکتورهای ۳ و ۴ نشان می‌دهد:</p>
    <table class="corp-table" cellspacing="0" cellpadding="0">
      <thead>
        <tr>
          <th style="width:22%;">شرح</th>
          <th>تعداد بچ تولیدشده</th>
          <th>زمان خالص تولید (ساعت)</th>
          <th>میانگین زمان تولید هر بچ (ساعت)</th>
          <th>حدود زمانی روزانه</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="label-cell">رآکتور ۳</td>
          <td class="num-cell">${fmtFaNum(bc3, 0)}</td>
          <td class="num-cell">${fmtHoursHMM(t3.netProductionHours)}</td>
          <td class="num-cell">${fmtFaNum(avgB3, 0)}</td>
          <td class="num-cell">${fmtDaysAndHours(avgB3)}</td>
        </tr>
        <tr>
          <td class="label-cell">رآکتور ۴</td>
          <td class="num-cell">${fmtFaNum(bc4, 0)}</td>
          <td class="num-cell">${fmtHoursHMM(t4.netProductionHours)}</td>
          <td class="num-cell">${fmtFaNum(avgB4, 0)}</td>
          <td class="num-cell">${fmtDaysAndHours(avgB4)}</td>
        </tr>
        <tr class="total-row">
          <td class="label-cell">مجموع / میانگین</td>
          <td class="num-cell">${fmtFaNum(bcTot, 0)}</td>
          <td class="num-cell">${fmtHoursHMM(netTot)}</td>
          <td class="num-cell">${fmtFaNum(avgBTot, 0)}</td>
          <td class="num-cell">${fmtDaysAndHours(avgBTot)}</td>
        </tr>
      </tbody>
    </table>
    <div class="analysis-box">${escapeHtml(narrative.sec2BatchesText)}</div>
  `;

  const section3Html = `
    <br style="page-break-before: always;" />
    <div class="section-heading">۳. میزان توقفات بین بچ‌ها و در حین تولید:</div>
    <p class="body-text">جدول زیر مجموع کل زمان در دسترس، زمان خالص تولیدی و زمان توقفات موجود در سیستم را به تفکیک برای رآکتورهای ۳ و ۴ در ${escapeHtml(periodPhrase)} نشان می‌دهد:</p>
    <table class="corp-table" cellspacing="0" cellpadding="0">
      <thead>
        <tr>
          <th>شرح</th>
          <th>زمان کل در دسترس</th>
          <th>زمان خالص تولید</th>
          <th>زمان توقف بین تولید</th>
          <th>زمان توقف حین تولید</th>
          <th>مجموع زمان توقفات</th>
          <th>درصد کل توقفات</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="label-cell">رآکتور ۳</td>
          <td class="num-cell">${fmtHoursHMM(avail3)}</td>
          <td class="num-cell">${fmtHoursHMM(t3.netProductionHours)}</td>
          <td class="num-cell">${fmtHoursHMM(b3.standbyStopHours)}</td>
          <td class="num-cell">${fmtHoursHMM(b3.inProcessStopHours)}</td>
          <td class="num-cell">${fmtHoursHMM(stopTot3)}</td>
          <td class="num-cell">${fmtFaNum(stopPct3, 1)}٪</td>
        </tr>
        <tr>
          <td class="label-cell">رآکتور ۴</td>
          <td class="num-cell">${fmtHoursHMM(avail4)}</td>
          <td class="num-cell">${fmtHoursHMM(t4.netProductionHours)}</td>
          <td class="num-cell">${fmtHoursHMM(b4.standbyStopHours)}</td>
          <td class="num-cell">${fmtHoursHMM(b4.inProcessStopHours)}</td>
          <td class="num-cell">${fmtHoursHMM(stopTot4)}</td>
          <td class="num-cell">${fmtFaNum(stopPct4, 1)}٪</td>
        </tr>
        <tr class="total-row">
          <td class="label-cell">مجموع</td>
          <td class="num-cell">${fmtHoursHMM(availTot)}</td>
          <td class="num-cell">${fmtHoursHMM(netTot)}</td>
          <td class="num-cell">${fmtHoursHMM(b3.standbyStopHours + b4.standbyStopHours)}</td>
          <td class="num-cell">${fmtHoursHMM(b3.inProcessStopHours + b4.inProcessStopHours)}</td>
          <td class="num-cell">${fmtHoursHMM(stopTotAll)}</td>
          <td class="num-cell">${fmtFaNum(stopPctAll, 1)}٪</td>
        </tr>
      </tbody>
    </table>
    <div class="sub-heading">بررسی کلی توقفات دو رآکتور:</div>
    ${renderBulletsHtml(narrative.sec3OverviewBullets)}

    <br style="page-break-before: always;" />
    <div class="reactor-section-title">(( رآکتور ۳ ))</div>
    <p class="body-text">نمودار زیر ساعت تولید و ساعت توقف را در رآکتور ۳ به تفکیک هر ماه در ${escapeHtml(periodPhrase)} نشان می‌دهد:</p>
    ${chartImgHtml(c1, 760, 290)}
    <div class="analysis-box">${escapeHtml(narrative.sec3R3MonthlyText)}</div>

    <br style="page-break-before: always;" />
    <p class="body-text">در نمودارهای زیر سهم تولید و توقف و همچنین تفکیک توقفات حین تولید و بین تولید بر اساس درصد برای رآکتور ۳ بیان شده است:</p>
    ${chartPairHtml(c2, c3)}
    <div class="analysis-box">${escapeHtml(narrative.sec3R3ShareText)}</div>

    <br style="page-break-before: always;" />
    <p class="body-text">در نمودار زیر دسته‌بندی درصدی زمان توقفات کل تولید برای رآکتور ۳ ذکر شده است:</p>
    ${chartImgHtml(c4, 660, 260)}
    <div class="analysis-box">${escapeHtml(narrative.sec3R3TotalReasonsText)}</div>

    <br style="page-break-before: always;" />
    <p class="body-text">نمودارهای زیر سهم زمانی هر یک از دلایل توقف را به تفکیک حین تولید و بین تولید برای رآکتور ۳ نشان می‌دهند:</p>
    ${chartPairHtml(c5, c6)}
    <div class="sub-heading">توقفات حین تولید (رآکتور ۳):</div>
    ${renderBulletsHtml(narrative.sec3R3InProcessBullets)}
    <div class="sub-heading">توقفات بین تولید (رآکتور ۳):</div>
    ${renderBulletsHtml(narrative.sec3R3BetweenBullets)}

    <br style="page-break-before: always;" />
    <div class="reactor-section-title">(( رآکتور ۴ ))</div>
    <p class="body-text">نمودار زیر ساعت تولید و ساعت توقف را در رآکتور ۴ به تفکیک هر ماه در ${escapeHtml(periodPhrase)} نشان می‌دهد:</p>
    ${chartImgHtml(c7, 760, 290)}
    <div class="analysis-box">${escapeHtml(narrative.sec3R4MonthlyText)}</div>

    <br style="page-break-before: always;" />
    <p class="body-text">در نمودارهای زیر سهم تولید و توقف و همچنین تفکیک توقفات حین تولید و بین تولید بر اساس درصد برای رآکتور ۴ بیان شده است:</p>
    ${chartPairHtml(c8, c9)}
    <div class="analysis-box">${escapeHtml(narrative.sec3R4ShareText)}</div>

    <br style="page-break-before: always;" />
    <p class="body-text">در نمودار زیر دسته‌بندی درصدی زمان توقفات کل تولید برای رآکتور ۴ ذکر شده است:</p>
    ${chartImgHtml(c10, 660, 260)}
    <div class="analysis-box">${escapeHtml(narrative.sec3R4TotalReasonsText)}</div>

    <br style="page-break-before: always;" />
    <p class="body-text">نمودارهای زیر سهم زمانی هر یک از دلایل توقف را به تفکیک حین تولید و بین تولید برای رآکتور ۴ نشان می‌دهند:</p>
    ${chartPairHtml(c11, c12)}
    <div class="sub-heading">توقفات حین تولید (رآکتور ۴):</div>
    ${renderBulletsHtml(narrative.sec3R4InProcessBullets)}
    <div class="sub-heading">توقفات بین تولید (رآکتور ۴):</div>
    ${renderBulletsHtml(narrative.sec3R4BetweenBullets)}

    <br style="page-break-before: always;" />
    <div class="sub-heading" style="font-size:15pt;">نتیجه‌گیری بخش توقفات و جداول تفکیکی علل توقف:</div>
    ${renderBulletsHtml(narrative.sec3ConclusionBullets)}
    <p class="body-text" style="margin-top:10pt;">در جداول زیر علل ۷گانه توقفات بر اساس دوره توقف (حین تولید، بین تولید و کل تولید) برای هر دو رآکتور بیان شده است:</p>
    ${buildStopMatrixHtml(narrative.matrixR3)}
    <div style="height:10pt;"></div>
    ${buildStopMatrixHtml(narrative.matrixR4)}
  `;

  const renderStoichRow = (s: typeof narrative.stoichR3, isTotal = false) => `
    <tr class="${isTotal ? 'total-row' : ''}">
      <td class="label-cell">${escapeHtml(s.label)}</td>
      <td class="num-cell">${fmtFaNum(s.acidLiter, 0)}</td>
      <td class="num-cell">${fmtFaNum(s.acidMol, 0)}</td>
      <td class="num-cell">${fmtFaNum(s.pureAlcoholLiter, 0)}</td>
      <td class="num-cell">${fmtFaNum(s.pureAlcoholMol, 0)}</td>
      <td class="num-cell">${fmtFaNum(s.nominalEaLiter, 0)}</td>
      <td class="num-cell">${fmtFaNum(s.nominalEaMol, 0)}</td>
      <td class="num-cell">${fmtFaNum(s.actualEaLiter, 0)}</td>
      <td class="num-cell">${fmtFaNum(s.actualEaMol, 0)}</td>
      <td class="num-cell" style="font-weight:bold; color:#1b365d;">${fmtFaNum(s.efficiencyPct, 1)}٪</td>
    </tr>
  `;

  const section4Html = `
    <br style="page-break-before: always;" />
    <div class="section-heading">۴. مقایسه ورودی مواد اولیه، خروجی محصولات و راندمان عملکردی:</div>
    <p class="body-text">جدول زیر میزان الکل و اسید ورودی به سیستم و آزئوتروپ خروجی از سیستم را به تفکیک رآکتورهای ۳ و ۴ نشان می‌دهد:</p>
    <table class="corp-table" cellspacing="0" cellpadding="0">
      <thead>
        <tr>
          <th>شرح</th>
          <th>میزان اسید ورودی (کیلوگرم/لیتر)</th>
          <th>میزان الکل ورودی (لیتر)</th>
          <th>میانگین درجه الکل ورودی</th>
          <th>میزان آزئوتروپ خروجی (لیتر)</th>
          <th>میانگین درجه آزئوتروپ</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="label-cell">رآکتور ۳</td>
          <td class="num-cell">${fmtFaNum(t3.inputAcidLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(t3.inputAlcoholLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(t3.avgAlcoholDegree, 1)}</td>
          <td class="num-cell">${fmtFaNum(t3.outputAzeotropeLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(t3.avgAzeotropeDegree, 1)}</td>
        </tr>
        <tr>
          <td class="label-cell">رآکتور ۴</td>
          <td class="num-cell">${fmtFaNum(t4.inputAcidLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(t4.inputAlcoholLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(t4.avgAlcoholDegree, 1)}</td>
          <td class="num-cell">${fmtFaNum(t4.outputAzeotropeLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(t4.avgAzeotropeDegree, 1)}</td>
        </tr>
        <tr class="total-row">
          <td class="label-cell">مجموع / میانگین</td>
          <td class="num-cell">${fmtFaNum(t3.inputAcidLiter + t4.inputAcidLiter, 0)}</td>
          <td class="num-cell">${fmtFaNum(totalAlc, 0)}</td>
          <td class="num-cell">${fmtFaNum(avgAlcDeg, 1)}</td>
          <td class="num-cell">${fmtFaNum(totalVol, 0)}</td>
          <td class="num-cell">${fmtFaNum(avgDegTotal, 1)}</td>
        </tr>
      </tbody>
    </table>

    <p class="body-text" style="margin-top:12pt;">با خالص‌سازی الکل ورودی و آزئوتروپ خروجی، جدول زیر مقادیر اسمی و واقعی اتیل استات تولیدشده را بر اساس نسبت استوکیومتری و مولی نشان می‌دهد:</p>
    <table class="corp-table compact-table" cellspacing="0" cellpadding="0">
      <thead>
        <tr>
          <th>شرح</th>
          <th>اسید ورودی</th>
          <th>مول اسید ورودی</th>
          <th>الکل خالص ورودی</th>
          <th>مول الکل خالص</th>
          <th>اتیل خالص اسمی</th>
          <th>مول اتیل اسمی</th>
          <th>اتیل خالص واقعی</th>
          <th>مول اتیل واقعی</th>
          <th>راندمان تولید</th>
        </tr>
      </thead>
      <tbody>
        ${renderStoichRow(narrative.stoichR3)}
        ${renderStoichRow(narrative.stoichR4)}
        ${renderStoichRow(narrative.stoichTotal, true)}
      </tbody>
    </table>
    <div class="analysis-box">${escapeHtml(narrative.sec4EfficiencyText)}</div>
  `;

  const section5Html = `
    <br style="page-break-before: always;" />
    <div class="section-heading">۵. مدت زمان تزریق مواد اولیه و محصول‌گیری:</div>
    <p class="body-text">جدول زیر نشان‌دهنده مدت زمان، مقدار و سرعت تزریق مواد اولیه، محصول‌گیری و آبگیری در رآکتور ۳ می‌باشد:</p>
    ${buildInjectionTableHtml(3, t3)}
    <div class="analysis-box">${escapeHtml(narrative.sec5R3Text)}</div>

    <p class="body-text" style="margin-top:14pt;">جدول زیر نشان‌دهنده مدت زمان، مقدار و سرعت تزریق مواد اولیه، محصول‌گیری و آبگیری در رآکتور ۴ می‌باشد:</p>
    ${buildInjectionTableHtml(4, t4)}
    <div class="analysis-box">${escapeHtml(narrative.sec5R4Text)}</div>
  `;

  const section6Html = `
    <br style="page-break-before: always;" />
    <div class="section-heading">۶. تقسیم‌بندی میزان آزئوتروپ بر اساس درجه آن و ساعت (پایداری کیفی):</div>
    <p class="body-text">در نمودارها و جدول زیر میزان آزئوتروپ خروجی و ساعت تولید بر اساس ۵ بازه درجه خلوص برای رآکتور ۳ دسته‌بندی و درصدگیری شده است:</p>
    ${chartPairHtml(c13, c14)}
    ${buildQualityTableHtml(3, r3.stability)}
    <div class="analysis-box">${escapeHtml(narrative.sec6R3Text)}</div>

    <br style="page-break-before: always;" />
    <p class="body-text">در نمودارها و جدول زیر میزان آزئوتروپ خروجی و ساعت تولید بر اساس ۵ بازه درجه خلوص برای رآکتور ۴ دسته‌بندی و درصدگیری شده است:</p>
    ${chartPairHtml(c16, c15)}
    ${buildQualityTableHtml(4, r4.stability)}
    <div class="analysis-box">${escapeHtml(narrative.sec6R4Text)}</div>

    <div class="sub-heading" style="margin-top:14pt; font-size:15pt;">نتیجه‌گیری نهایی گزارش:</div>
    ${renderBulletsHtml(narrative.sec6FinalConclusionBullets)}
  `;

  const section7Html =
    narrative.yoyRows.length > 0
      ? `
    <br style="page-break-before: always;" />
    <div class="section-heading">۷. مقایسه عملکرد با دوره مشابه سال قبل (${toFaDigits(year - 1)} در برابر ${toFaDigits(year)}):</div>
    ${narrative.yoyRows
      .map(
        (row) => `
      <table class="corp-table" cellspacing="0" cellpadding="0" style="margin-bottom:10pt;">
        <thead>
          <tr><th colspan="6" class="reactor-banner">${escapeHtml(row.reactorLabel)}</th></tr>
          <tr>
            <th>پارامترها / سال</th>
            <th>زمان تولید</th>
            <th>زمان توقف</th>
            <th>سرعت آزئوتروپ (L/h)</th>
            <th>درجه آزئوتروپ</th>
            <th>راندمان مولی</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="label-cell">${toFaDigits(row.prevYear)}</td>
            <td class="num-cell">${fmtFaNum(row.prevProdPct, 1)}٪</td>
            <td class="num-cell">${fmtFaNum(row.prevStopPct, 1)}٪</td>
            <td class="num-cell">${fmtFaNum(row.prevSpeed, 0)}</td>
            <td class="num-cell">${fmtFaNum(row.prevDegree, 1)}</td>
            <td class="num-cell">${fmtFaNum(row.prevEff, 1)}٪</td>
          </tr>
          <tr>
            <td class="label-cell">${toFaDigits(row.currYear)}</td>
            <td class="num-cell">${fmtFaNum(row.currProdPct, 1)}٪</td>
            <td class="num-cell">${fmtFaNum(row.currStopPct, 1)}٪</td>
            <td class="num-cell">${fmtFaNum(row.currSpeed, 0)}</td>
            <td class="num-cell">${fmtFaNum(row.currDegree, 1)}</td>
            <td class="num-cell">${fmtFaNum(row.currEff, 1)}٪</td>
          </tr>
          <tr class="total-row">
            <td class="label-cell">درصد تغییر</td>
            <td class="num-cell">${row.diffProdPct >= 0 ? '+' : ''}${fmtFaNum(row.diffProdPct, 1)}٪</td>
            <td class="num-cell">${row.diffStopPct >= 0 ? '+' : ''}${fmtFaNum(row.diffStopPct, 1)}٪</td>
            <td class="num-cell">${row.diffSpeedPct >= 0 ? '+' : ''}${fmtFaNum(row.diffSpeedPct, 1)}٪</td>
            <td class="num-cell">${row.diffDegreePct >= 0 ? '+' : ''}${fmtFaNum(row.diffDegreePct, 1)}٪</td>
            <td class="num-cell">${row.diffEffPct >= 0 ? '+' : ''}${fmtFaNum(row.diffEffPct, 1)}٪</td>
          </tr>
        </tbody>
      </table>`
      )
      .join('')}
    ${renderBulletsHtml(narrative.sec7YoYBullets)}
  `
      : '';

  // --- پارت مجزای هدر و فوتر سازمانی (روش استاندارد MS Word جهت جلوگیری از نمایش تکراری در انتهای سند) ---
  const headerFooterHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40" dir="rtl" lang="fa">
<head><meta charset="utf-8" /></head>
<body style="font-family:'B Nazanin', Tahoma, sans-serif; direction:rtl;">
  <div style="mso-element:header" id="fh1"><p style="margin:0;">&nbsp;</p></div>
  <div style="mso-element:footer" id="ff1"><p style="margin:0;">&nbsp;</p></div>
  <div style="mso-element:header" id="h1">
    <table style="width:100%; border-collapse:collapse; font-family:'B Nazanin', Tahoma, sans-serif; font-size:11pt; color:#1b365d;" cellspacing="0" cellpadding="0">
      <tr>
        <td style="width:65%; vertical-align:middle; border:none;">
          <div style="border-bottom:2.2pt solid #1b365d; height:3pt;">&nbsp;</div>
        </td>
        <td style="width:35%; text-align:left; font-weight:bold; padding-right:10pt; white-space:nowrap; border:none;">
          ${escapeHtml(headerTitle)}
        </td>
      </tr>
    </table>
  </div>
  <div style="mso-element:footer" id="f1">
    <table style="width:100%; border-collapse:collapse; font-family:'B Nazanin', Tahoma, sans-serif; font-size:10.5pt; color:#1b365d;" cellspacing="0" cellpadding="0">
      <tr>
        <td style="width:28%; text-align:left; font-weight:bold; white-space:nowrap; border:none;">
          ${escapeHtml(footerPeriodLabel)}
        </td>
        <td style="width:72%; vertical-align:middle; padding-right:10pt; border:none;">
          <div style="border-bottom:2.2pt solid #1b365d; height:3pt;">&nbsp;</div>
        </td>
      </tr>
      <tr>
        <td colspan="2" style="text-align:center; font-size:10.5pt; padding-top:3pt; color:#0f172a; border:none;">
          صفحه: <span style="mso-field-code:' PAGE '"></span>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;

  const mainHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40" dir="rtl" lang="fa">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(coverTitle)}</title>
<!--[if gte mso 9]>
<xml>
  <w:WordDocument>
    <w:View>Print</w:View>
    <w:Zoom>100</w:Zoom>
    <w:DoNotOptimizeForBrowser/>
  </w:WordDocument>
</xml>
<![endif]-->
<style>
  @page Section1 {
    size: 29.7cm 21.0cm;
    mso-page-orientation: landscape;
    margin: 1.5cm 1.6cm 1.5cm 1.6cm;
    mso-header-margin: 0.7cm;
    mso-footer-margin: 0.7cm;
    mso-title-page: yes;
    mso-header: url("${HEADER_FILE_URI}") h1;
    mso-footer: url("${HEADER_FILE_URI}") f1;
    mso-first-header: url("${HEADER_FILE_URI}") fh1;
    mso-first-footer: url("${HEADER_FILE_URI}") ff1;
  }
  div.Section1 { page: Section1; }

  body {
    font-family: "B Nazanin", "BNazanin", Tahoma, Arial, sans-serif;
    direction: rtl;
    text-align: right;
    color: #0f172a;
    font-size: 13.5pt;
    line-height: 1.75;
    margin: 0;
    padding: 0;
  }

  /* شناسنامه پروژه دقیقاً مطابق تصویر مرجع دوم */
  .identity-table {
    width: 60%;
    border-collapse: collapse;
    margin-right: 12pt;
    font-family: "B Nazanin", Tahoma, sans-serif;
    font-size: 16.5pt;
  }
  .identity-table td {
    padding: 10pt 12pt;
    border: none;
    vertical-align: middle;
  }
  .id-label {
    width: 34%;
    font-weight: bold;
    color: #000000;
    text-align: right;
  }
  .id-value {
    width: 66%;
    color: #000000;
    text-align: right;
  }

  /* تیترها با فونت B Titr */
  .section-heading {
    font-family: "B Titr", "BTitrBold", Tahoma, sans-serif;
    font-size: 16pt;
    font-weight: bold;
    color: #1b365d;
    border-right: 4pt solid #1b365d;
    padding-right: 8pt;
    margin: 4pt 0 10pt 0;
    page-break-after: avoid;
  }
  .sub-heading {
    font-family: "B Titr", "BTitrBold", Tahoma, sans-serif;
    font-size: 13.5pt;
    font-weight: bold;
    color: #1e3a5f;
    margin: 10pt 0 5pt 0;
    page-break-after: avoid;
  }
  .reactor-section-title {
    font-family: "B Titr", "BTitrBold", Tahoma, sans-serif;
    font-size: 16pt;
    font-weight: bold;
    color: #1b365d;
    text-align: center;
    background-color: #eef3f9;
    border: 1.2pt solid #1b365d;
    padding: 5pt 12pt;
    margin: 4pt 0 10pt 0;
  }

  /* متن بدنه و کادر تحلیلی با فونت B Nazanin */
  .body-text {
    font-family: "B Nazanin", Tahoma, sans-serif;
    font-size: 13.5pt;
    margin: 4pt 0 7pt 0;
    text-align: justify;
    page-break-after: avoid;
  }
  .analysis-box {
    font-family: "B Nazanin", Tahoma, sans-serif;
    font-size: 13.5pt;
    background-color: #f8fafc;
    border: 0.75pt solid #cbd5e1;
    border-right: 3.5pt solid #1b365d;
    padding: 8pt 12pt;
    margin: 8pt 0 10pt 0;
    text-align: justify;
    line-height: 1.8;
  }
  ul.corp-list {
    margin: 4pt 18pt 8pt 0;
    padding: 0;
  }
  ul.corp-list li {
    font-family: "B Nazanin", Tahoma, sans-serif;
    font-size: 13pt;
    margin-bottom: 4pt;
    text-align: justify;
    line-height: 1.7;
  }

  /* جداول سازمانی با کادربندی دقیق و مرتب */
  table.corp-table {
    width: 100%;
    border-collapse: collapse;
    margin: 6pt 0 10pt 0;
    font-family: "B Nazanin", Tahoma, sans-serif;
    font-size: 12.5pt;
    border: 1.5pt solid #1b365d;
  }
  table.corp-table th {
    background-color: #1b365d;
    color: #ffffff;
    font-family: "B Titr", "BTitrBold", Tahoma, sans-serif;
    font-size: 11.5pt;
    font-weight: bold;
    padding: 6pt 5pt;
    border: 0.75pt solid #cbd5e1;
    text-align: center;
  }
  table.corp-table th.reactor-banner {
    background-color: #0f2544;
    font-size: 12.5pt;
    padding: 5pt;
  }
  table.corp-table td {
    padding: 5.5pt 6pt;
    border: 0.75pt solid #94a3b8;
    vertical-align: middle;
  }
  table.corp-table tbody tr:nth-child(even) {
    background-color: #f8fafc;
  }
  table.corp-table tr.total-row td {
    background-color: #e6eef8;
    font-weight: bold;
    border-top: 1.5pt solid #1b365d;
  }
  table.compact-table {
    font-size: 10.5pt;
  }
  table.compact-table th {
    font-size: 9.5pt;
    padding: 4pt 3pt;
  }
  table.compact-table td {
    padding: 4pt 3pt;
  }
  .label-cell {
    font-weight: bold;
    text-align: right;
    color: #0f172a;
  }
  .num-cell {
    text-align: center;
  }

  /* نمودارها */
  .chart-box {
    text-align: center;
    margin: 6pt auto;
    padding: 6pt;
    border: 0.75pt solid #dbe4f0;
    background-color: #ffffff;
  }
  table.chart-pair-table {
    width: 100%;
    border-collapse: collapse;
    margin: 4pt 0 8pt 0;
  }
</style>
</head>
<body>
<div class="Section1">
  ${coverPageHtml}
  ${identityPageHtml}
  ${section1Html}
  ${section2Html}
  ${section3Html}
  ${section4Html}
  ${section5Html}
  ${section6Html}
  ${section7Html}

  <div style="text-align:center; font-family:'B Titr', Tahoma, sans-serif; font-size:15pt; color:#1b365d; margin-top:24pt;">پایان</div>
</div>
</body>
</html>`;

  // بسته‌بندی MHTML استاندارد MS Word (دقیقاً مشابه ساختار سالم excelFullWordExportUtils)
  const boundary = '----=_NextPart_HalalSazan_ManagementReport_2026';
  const mhtmlParts: string[] = [
    'MIME-Version: 1.0',
    `Content-Type: multipart/related; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="utf-8"',
    'Content-Transfer-Encoding: 8bit',
    `Content-Location: ${CHART_BASE_URI}/report.htm`,
    '',
    mainHtml,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="utf-8"',
    'Content-Transfer-Encoding: 8bit',
    `Content-Location: ${HEADER_FILE_URI}`,
    '',
    headerFooterHtml,
  ];

  for (const ch of charts) {
    mhtmlParts.push(
      '',
      `--${boundary}`,
      'Content-Type: image/png',
      'Content-Transfer-Encoding: base64',
      `Content-Location: ${chartUri(ch.id)}`,
      '',
      wrapBase64(ch.base64Png)
    );
  }

  mhtmlParts.push('', `--${boundary}--`, '');

  const blob = new Blob([mhtmlParts.join('\r\n')], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const fileSafePeriod =
    selectedMonths.length > 0 && selectedMonths.length < 12
      ? `_M${[...selectedMonths].sort((x, y) => x - y).join('-')}`
      : '_FullYear';
  a.href = url;
  a.download = `HalalSazan_ManagementReport_${year}${fileSafePeriod}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};
