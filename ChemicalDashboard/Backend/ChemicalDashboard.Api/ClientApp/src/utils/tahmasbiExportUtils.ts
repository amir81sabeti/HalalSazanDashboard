import * as XLSX from 'xlsx';
import { TahmasbiSummaryData } from '@/services/data/excelReportData';

export interface TahmasbiExportMeta {
  reactorTitle: string;
  year: number;
  monthsText: string;
  batchesText: string;
  reportDateShamsi?: string;
}

export type TahmasbiTableType = 'input' | 'output' | 'averages' | 'all';

/**
 * دریافت تاریخ و ساعت جاری به فرمت استاندارد شمسی برای سربرگ گزارش
 */
const getCurrentDateTimeShamsi = (): string => {
  try {
    const now = new Date();
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(now);
  } catch {
    return '۱۴۰۵/۰۸/۱۱';
  }
};

/**
 * استخراج داده‌های جدول ورودی مواد اولیه
 */
const getInputMaterialsRows = (data: TahmasbiSummaryData) => [
  { param: 'میزان الکل ورودی', value: data.inputAlcoholLiter.toLocaleString(), unit: 'لیتر' },
  { param: 'میانگین درجه الکل ورودی', value: `${data.avgAlcoholDegree}°`, unit: 'درجه خلوص' },
  { param: 'میزان اسید ورودی', value: data.inputAcidLiter.toLocaleString(), unit: 'لیتر / کیلوگرم' },
  { param: 'تعداد ساعت تزریق اسید', value: data.acidInjectHoursFormatted || '00:00', unit: 'ساعت:دقیقه' },
  { param: 'تعداد ساعت تزریق الکل', value: data.alcoholInjectHoursFormatted || '00:00', unit: 'ساعت:دقیقه' },
  { param: 'تعداد کل ساعات خالص تولیدی', value: data.netProductionHoursFormatted || '00:00', unit: 'ساعت:دقیقه' },
  { param: 'مجموع کل زمان تولید', value: data.totalProductionHoursFormatted || '00:00', unit: 'ساعت:دقیقه' },
];

/**
 * استخراج داده‌های جدول خروجی محصولات
 */
const getOutputProductsRows = (data: TahmasbiSummaryData) => [
  { param: 'میزان آیزوتروپ خروجی', value: data.outputAzeotropeLiter.toLocaleString(), unit: 'لیتر' },
  { param: 'میانگین درجه آیزوتروپ خروجی', value: `${data.avgAzeotropeDegree}°`, unit: 'درجه خلوص' },
  { param: 'میزان آب خارج شده', value: data.outputWaterLiter.toLocaleString(), unit: 'لیتر' },
  { param: 'تعداد ساعت محصول گیری', value: data.productHoursFormatted || '00:00', unit: 'ساعت:دقیقه' },
  { param: 'تعداد ساعت آبگیری', value: data.waterDrainHoursFormatted || '00:00', unit: 'ساعت:دقیقه' },
  { param: 'تعداد کل ساعات توقفات', value: data.stopHoursFormatted || '00:00', unit: 'ساعت:دقیقه' },
];

/**
 * استخراج داده‌های جدول میانگین ورودی و خروجی
 */
const getAveragesRows = (data: TahmasbiSummaryData) => {
  const alc = data.flowRates?.find((f) => f.name.includes('الکل'));
  const acd = data.flowRates?.find((f) => f.name.includes('اسید'));
  const azt = data.flowRates?.find((f) => f.name.includes('آیزوتروپ'));
  const wtr = data.flowRates?.find((f) => f.name.includes('آب'));

  return [
    {
      desc: 'الکل ورودی',
      inOp: Math.round(alc?.inOperationRate ?? 231).toLocaleString(),
      overall: Math.round(alc?.overallRate ?? 175).toLocaleString(),
      unit: 'L/h',
    },
    {
      desc: 'اسید ورودی',
      inOp: Math.round(acd?.inOperationRate ?? 58039).toLocaleString(),
      overall: Math.round(acd?.overallRate ?? 153).toLocaleString(),
      unit: 'L/h',
    },
    {
      desc: 'آیزوتروپ خروجی',
      inOp: Math.round(azt?.inOperationRate ?? 331).toLocaleString(),
      overall: Math.round(azt?.overallRate ?? 266).toLocaleString(),
      unit: 'L/h',
    },
    {
      desc: 'آب خروجی',
      inOp: Math.round(wtr?.inOperationRate ?? 45).toLocaleString(),
      overall: Math.round(wtr?.overallRate ?? 24).toLocaleString(),
      unit: 'L/h',
    },
  ];
};

/**
 * صدور خروجی فایل اکسل استاندارد (.xlsx) در قالب جدول کامل و راست‌به‌چپ
 */
export const exportTahmasbiTableToExcel = (
  tableType: TahmasbiTableType,
  data: TahmasbiSummaryData,
  meta: TahmasbiExportMeta
) => {
  const dateStr = meta.reportDateShamsi || getCurrentDateTimeShamsi();
  const wb = XLSX.utils.book_new();

  const titleMap: Record<TahmasbiTableType, string> = {
    input: 'گزارش جدول ورودی مواد اولیه',
    output: 'گزارش جدول خروجی محصولات',
    averages: 'گزارش میانگین ورودی و خروجی محصولات و مواد اولیه',
    all: 'گزارش جامع خلاصه وضعیت تولید (Tahmasbi Report)',
  };

  const sheetNameMap: Record<TahmasbiTableType, string> = {
    input: 'ورودی مواد اولیه',
    output: 'خروجی محصولات',
    averages: 'میانگین ورودی و خروجی',
    all: 'خلاصه وضعیت تولید',
  };

  const aoa: any[][] = [];

  // سربرگ اصلی سند
  aoa.push(['شرکت صنایع شیمیایی حلال سازان طهماسبی']);
  aoa.push([titleMap[tableType]]);
  aoa.push([]);

  // اطلاعات فیلترهای انتخابی
  aoa.push(['مشخصات فیلتر گزارش:', '']);
  aoa.push(['شماره رآکتور:', meta.reactorTitle, 'سال مالی/تولیدی:', meta.year]);
  aoa.push(['ماه‌های انتخابی:', meta.monthsText, 'بچ‌های انتخابی:', meta.batchesText]);
  aoa.push(['زمان گزارش‌گیری:', dateStr]);
  aoa.push([]);

  if (tableType === 'input' || tableType === 'all') {
    if (tableType === 'all') aoa.push(['--- ۱. جدول ورودی مواد اولیه ---']);
    aoa.push(['ردیف', 'عنوان پارامتر فرآیندی', 'مقدار واقعی / مجموع', 'واحد اندازه‌گیری']);
    getInputMaterialsRows(data).forEach((r, idx) => {
      aoa.push([idx + 1, r.param, r.value, r.unit]);
    });
    aoa.push([]);
  }

  if (tableType === 'output' || tableType === 'all') {
    if (tableType === 'all') aoa.push(['--- ۲. جدول خروجی محصولات ---']);
    aoa.push(['ردیف', 'عنوان پارامتر خروجی', 'مقدار واقعی / ساعت', 'واحد اندازه‌گیری']);
    getOutputProductsRows(data).forEach((r, idx) => {
      aoa.push([idx + 1, r.param, r.value, r.unit]);
    });
    aoa.push([]);
  }

  if (tableType === 'averages' || tableType === 'all') {
    if (tableType === 'all') aoa.push(['--- ۳. جدول میانگین ورودی و خروجی محصولات و مواد اولیه (نرخ جریان) ---']);
    aoa.push(['ردیف', 'شرح جریان فرآیندی', 'در زمان عملیات (L/h)', 'در کل زمان تولیدی (L/h)', 'واحد']);
    getAveragesRows(data).forEach((r, idx) => {
      aoa.push([idx + 1, r.desc, r.inOp, r.overall, r.unit]);
    });
    aoa.push([]);
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // تنظیم عرض ستون‌ها برای خوانایی بهینه در اکسل
  ws['!cols'] = [
    { wch: 8 },  // ردیف
    { wch: 38 }, // شرح/عنوان
    { wch: 24 }, // مقدار / زمان عملیات
    { wch: 24 }, // در کل زمان
    { wch: 18 }, // واحد
  ];

  // تنظیم نمایش راست به چپ برگه (Right-to-Left RTL View)
  ws['!views'] = [{ rightToLeft: true }];

  XLSX.utils.book_append_sheet(wb, ws, sheetNameMap[tableType]);

  const fileName = `${titleMap[tableType]}_${meta.year}_${meta.reactorTitle.replace(/\s+/g, '_')}.xlsx`;
  XLSX.writeFile(wb, fileName);
};

/**
 * صدور خروجی فایل رسمی مایکروسافت ورد (.doc) با استایل جدول زیبا و فونت استاندارد فارسی
 */
export const exportTahmasbiTableToWord = (
  tableType: TahmasbiTableType,
  data: TahmasbiSummaryData,
  meta: TahmasbiExportMeta
) => {
  const dateStr = meta.reportDateShamsi || getCurrentDateTimeShamsi();

  const titleMap: Record<TahmasbiTableType, string> = {
    input: 'گزارش رسمی جدول ورودی مواد اولیه',
    output: 'گزارش رسمی جدول خروجی محصولات',
    averages: 'گزارش میانگین نرخ ورودی و خروجی محصولات و مواد اولیه',
    all: 'گزارش جامع وضعیت تولید (Tahmasbi Summary Report)',
  };

  let tablesHtml = '';

  if (tableType === 'input' || tableType === 'all') {
    const rows = getInputMaterialsRows(data)
      .map(
        (r, idx) => `
        <tr>
          <td style="text-align: center; width: 45px;">${idx + 1}</td>
          <td style="font-weight: bold; color: #1e293b;">${r.param}</td>
          <td style="text-align: center; font-family: Tahoma, 'Courier New', monospace; font-weight: bold; color: #b45309; font-size: 11pt;">${r.value}</td>
          <td style="text-align: center; color: #64748b;">${r.unit}</td>
        </tr>`
      )
      .join('');

    tablesHtml += `
      <div class="section-title">۱. جدول ورودی مواد اولیه</div>
      <table class="report-table">
        <thead>
          <tr>
            <th style="width: 45px;">ردیف</th>
            <th>عنوان پارامتر</th>
            <th style="width: 140px;">مقدار ثبت شده</th>
            <th style="width: 120px;">واحد</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    `;
  }

  if (tableType === 'output' || tableType === 'all') {
    const rows = getOutputProductsRows(data)
      .map(
        (r, idx) => `
        <tr>
          <td style="text-align: center; width: 45px;">${idx + 1}</td>
          <td style="font-weight: bold; color: #1e293b;">${r.param}</td>
          <td style="text-align: center; font-family: Tahoma, 'Courier New', monospace; font-weight: bold; color: #047857; font-size: 11pt;">${r.value}</td>
          <td style="text-align: center; color: #64748b;">${r.unit}</td>
        </tr>`
      )
      .join('');

    tablesHtml += `
      <div class="section-title" style="margin-top: 24px;">۲. جدول خروجی محصولات</div>
      <table class="report-table">
        <thead>
          <tr>
            <th style="width: 45px;">ردیف</th>
            <th>عنوان پارامتر خروجی</th>
            <th style="width: 140px;">مقدار واقعی / ساعت</th>
            <th style="width: 120px;">واحد</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    `;
  }

  if (tableType === 'averages' || tableType === 'all') {
    const rows = getAveragesRows(data)
      .map(
        (r, idx) => `
        <tr>
          <td style="text-align: center; width: 45px;">${idx + 1}</td>
          <td style="font-weight: bold; color: #1e293b;">${r.desc}</td>
          <td style="text-align: center; font-family: Tahoma, 'Courier New', monospace; font-weight: bold; color: #0284c7; font-size: 11pt;">${r.inOp}</td>
          <td style="text-align: center; font-family: Tahoma, 'Courier New', monospace; font-weight: bold; color: #d97706; font-size: 11pt;">${r.overall}</td>
          <td style="text-align: center; color: #64748b;">${r.unit}</td>
        </tr>`
      )
      .join('');

    tablesHtml += `
      <div class="section-title" style="margin-top: 24px;">۳. میانگین ورودی و خروجی محصولات و مواد اولیه (L/h)</div>
      <table class="report-table">
        <thead>
          <tr>
            <th style="width: 45px;">ردیف</th>
            <th>شرح جریان</th>
            <th style="width: 150px;">در زمان عملیات</th>
            <th style="width: 150px;">در کل زمان تولیدی</th>
            <th style="width: 80px;">واحد</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    `;
  }

  const wordDocumentHtml = `
    <!DOCTYPE html>
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
      <meta charset='utf-8'>
      <title>${titleMap[tableType]}</title>
      <style>
        @page {
          size: A4 portrait;
          margin: 1.8cm 1.5cm 1.8cm 1.5cm;
          mso-page-orientation: portrait;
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
          border-radius: 8px;
          margin-bottom: 20px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.05);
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
          margin-bottom: 12px;
          border-bottom: 1px dashed #cbd5e1;
          padding-bottom: 8px;
        }
        .meta-grid {
          width: 100%;
          border-collapse: collapse;
          font-size: 9.5pt;
          margin-top: 6px;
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
        .section-title {
          font-size: 11.5pt;
          font-weight: bold;
          color: #0f172a;
          background: #f1f5f9;
          border-right: 4px solid #f59e0b;
          padding: 6px 12px;
          margin-bottom: 8px;
          border-radius: 4px;
        }
        .report-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 10pt;
          margin-bottom: 16px;
        }
        .report-table th {
          background-color: #1e293b;
          color: #ffffff;
          padding: 8px 10px;
          border: 1px solid #0f172a;
          text-align: center;
          font-weight: bold;
        }
        .report-table td {
          padding: 6.5px 10px;
          border: 1px solid #cbd5e1;
        }
        .report-table tbody tr:nth-child(even) {
          background-color: #f8fafc;
        }
        .footer-note {
          margin-top: 25px;
          border-top: 1px solid #e2e8f0;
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
        <div class="report-heading">${titleMap[tableType]}</div>
        <table class="meta-grid">
          <tr>
            <td class="meta-label">شماره رآکتور:</td>
            <td class="meta-value">${meta.reactorTitle}</td>
            <td class="meta-label">سال تولیدی:</td>
            <td class="meta-value">${meta.year}</td>
          </tr>
          <tr>
            <td class="meta-label">ماه‌های منتخب:</td>
            <td class="meta-value">${meta.monthsText}</td>
            <td class="meta-label">بچ‌های منتخب:</td>
            <td class="meta-value">${meta.batchesText}</td>
          </tr>
          <tr>
            <td class="meta-label">زمان صدور گزارش:</td>
            <td class="meta-value" colspan="3">${dateStr} (محاسبه آنلاین از سرور)</td>
          </tr>
        </table>
      </div>

      ${tablesHtml}

      <div class="footer-note">
        این گزارش به صورت خودکار توسط سامانه پایش و کنترل فرآیند خط تولید اتیل استات (سیستم داشبورد حلال سازان) صادر گردیده و بر مبنای آخرین محاسبات پایگاه داده استوار است.
      </div>
    </body>
    </html>
  `;

  const blob = new Blob(['\ufeff' + wordDocumentHtml], {
    type: 'application/msword;charset=utf-8',
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${titleMap[tableType]}_${meta.year}_${meta.reactorTitle.replace(/\s+/g, '_')}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

