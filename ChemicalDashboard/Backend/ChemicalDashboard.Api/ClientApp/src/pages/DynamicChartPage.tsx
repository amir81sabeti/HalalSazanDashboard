import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  Layers,
  Filter,
  SlidersHorizontal,
  Download,
  RefreshCw,
  Maximize2,
  Table,
  Activity,
  Droplets,
  Thermometer,
  Gauge,
  FlaskConical,
  Sparkles,
  Info,
  RotateCcw,
  Check,
  Plus,
  ChevronDown,
  Search,
  X,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  GitCompare,
  Copy,
  Trash2,
  ChevronsUpDown,
} from 'lucide-react';
import axios from 'axios';
import { useRealtime } from '@/services/realtime/RealtimeContext';
import {
  useBatches,
  useMultiBatchProcessChartData,
  type ProcessChartPoint,
  type BatchFilterItem,
} from '@/services/queries/useProcessChartData';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useToast } from '@/hooks/useToast';
import { PersianDatePicker } from '@/components/common/PersianDatePicker';
import { ColorPickerPopover } from '@/components/common/ColorPickerPopover';

interface MetricConfig {
  key: keyof ProcessChartPoint;
  label: string;
  category: 'product' | 'temp' | 'pressure' | 'chemistry';
  unit: string;
  color: string;
  defaultChecked?: boolean;
}

const AVAILABLE_METRICS: MetricConfig[] = [
  // محصول و آبگیری
  { key: 'productSpeed', label: 'سرعت محصول (AZG)', category: 'product', unit: 'L/h', color: '#f59e0b', defaultChecked: true },
  { key: 'productAmount', label: 'حجم کل محصول (AZG)', category: 'product', unit: 'L', color: '#d97706' },
  { key: 'agSpeed', label: 'سرعت آبگیری (AG)', category: 'product', unit: 'L/h', color: '#06b6d4', defaultChecked: true },
  { key: 'agAmount', label: 'حجم کل آبگیری (AG)', category: 'product', unit: 'L', color: '#3b82f6' },

  // دماها
  { key: 'distillationTopTemp', label: 'دمای بالای ستون تقطیر', category: 'temp', unit: '°C', color: '#ec4899', defaultChecked: true },
  { key: 'oilInputTemp', label: 'دمای روغن ورودی', category: 'temp', unit: '°C', color: '#ef4444' },
  { key: 'condenserWaterTemp', label: 'دمای آب ورود کندانسور', category: 'temp', unit: '°C', color: '#10b981' },
  { key: 'condenserOutWaterTemp', label: 'دمای آب خروج کندانسور', category: 'temp', unit: '°C', color: '#14b8a6' },
  { key: 'refluxFluidTemp', label: 'دمای سیال ریفلاکس', category: 'temp', unit: '°C', color: '#a855f7' },

  // فشارها
  { key: 'reactorPressure', label: 'فشار راکتور', category: 'pressure', unit: 'bar', color: '#3b82f6', defaultChecked: true },
  { key: 'distillationTopPressure', label: 'فشار بالای برج تقطیر', category: 'pressure', unit: 'bar', color: '#6366f1' },
  { key: 'oilInputPressure', label: 'فشار روغن ورودی', category: 'pressure', unit: 'bar', color: '#f97316' },
  { key: 'condenserWaterPressure', label: 'فشار آب کندانسور', category: 'pressure', unit: 'bar', color: '#8b5cf6' },

  // کیفی و شیمیایی
  { key: 'acidNumber', label: 'عدد اسیدی (AN)', category: 'chemistry', unit: 'mg KOH/g', color: '#84cc16' },
  { key: 'productDegree', label: 'درجه محصول', category: 'chemistry', unit: '%', color: '#10b981' },
  { key: 'refluxAmount', label: 'میزان ریفلاکس', category: 'chemistry', unit: 'L/h', color: '#8b5cf6' },
  { key: 'reactorLevel', label: 'اندازه سطح راکتور', category: 'chemistry', unit: 'cm', color: '#64748b' },
  { key: 'alcoholLiter', label: 'الکل ورودی', category: 'chemistry', unit: 'L', color: '#f43f5e' },
  { key: 'acidKg', label: 'اسید ورودی', category: 'chemistry', unit: 'Kg', color: '#475569' },
];

// پالت رنگ‌های با کنتراست بالا برای تفکیک واضح سری‌های چندبچ همزمان
const DISTINCT_SERIES_PALETTE = [
  '#f59e0b', // amber
  '#06b6d4', // cyan
  '#ec4899', // pink
  '#10b981', // emerald
  '#6366f1', // indigo
  '#ef4444', // red
  '#84cc16', // lime
  '#a855f7', // purple
  '#f97316', // orange
  '#0ea5e9', // sky
  '#14b8a6', // teal
  '#e11d48', // rose
  '#eab308', // yellow
  '#2563eb', // blue
  '#7c3aed', // violet
  '#059669', // green
];

const BATCH_ACCENT_COLORS = [
  '#f59e0b',
  '#06b6d4',
  '#ec4899',
  '#10b981',
  '#6366f1',
  '#ef4444',
  '#a855f7',
  '#f97316',
];

const BATCH_SYMBOLS = ['circle', 'diamond', 'triangle', 'rect', 'roundRect', 'pin'];

const COLOR_STORAGE_KEY = 'halalsazan_dynamic_chart_colors_v1';
const PANEL_STORAGE_KEY = 'halalsazan_dynamic_chart_panel_collapsed_v1';

const DEFAULT_METRIC_KEYS: (keyof ProcessChartPoint)[] = [
  'productSpeed',
  'agSpeed',
  'distillationTopTemp',
  'reactorPressure',
];

interface ActiveSeriesDescriptor {
  seriesKey: string;
  batchId: number;
  batchNumber: number;
  reactorId: number;
  metric: MetricConfig;
  label: string;
  color: string;
  defaultColor: string;
  batchIndex: number;
}

function loadSavedColors(): Record<string, string> {
  try {
    const raw = localStorage.getItem(COLOR_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export const DynamicChartPage: React.FC = () => {
  const toast = useToast();
  const echartsRef = useRef<ReactECharts>(null);
  const batchDropdownRef = useRef<HTMLDivElement>(null);

  // اشتراک در ارتباط زنده SignalR و ضربان قلب فرآیند
  const { isConnected: isSignalRConnected, isPulsing } = useRealtime();

  // وضعیت فیلتر راکتور و چندبچ همزمان (Multi-Batch Selection)
  const [selectedReactorId, setSelectedReactorId] = useState<number | undefined>(1);
  const [selectedBatchIds, setSelectedBatchIds] = useState<number[]>([]);
  const [isBatchDropdownOpen, setIsBatchDropdownOpen] = useState<boolean>(false);
  const [batchSearch, setBatchSearch] = useState<string>('');

  // وضعیت تاریخ شمسی (خالی به معنی نمایش کل بازه زمانی بچ‌ها)
  const [fromDateShamsi, setFromDateShamsi] = useState<string>('');
  const [toDateShamsi, setToDateShamsi] = useState<string>('');

  // وضعیت در حال درج رکورد تستی در دیتابیس
  const [isInserting, setIsInserting] = useState<boolean>(false);

  // تنظیمات محور و شاخص‌ها
  const [xAxisMode, setXAxisMode] = useState<'time' | 'dateTime' | 'step'>('dateTime');
  const [chartType, setChartType] = useState<'line' | 'area' | 'bar'>('line');
  const [multiAxis, setMultiAxis] = useState<boolean>(true);
  const [smoothCurves, setSmoothCurves] = useState<boolean>(true);
  const [showTable, setShowTable] = useState<boolean>(false);

  // وضعیت جمع‌شدن پنل سمت چپ انتخاب شاخص‌ها (ذخیره در کش مرورگر)
  const [isPanelCollapsed, setIsPanelCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PANEL_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // رنگ‌های سفارشی کاربر با ذخیره خودکار در localStorage
  const [customColors, setCustomColors] = useState<Record<string, string>>(loadSavedColors);
  // پاپ‌آپ فعال انتخاب رنگ: کلید رنگ + عنوان + رنگ پیش‌فرض + مختصات نمایش
  const [openColorPicker, setOpenColorPicker] = useState<{
    colorKey: string;
    label: string;
    defaultColor: string;
    top: number;
    left: number;
  } | null>(null);

  // شاخص‌های انتخاب‌شده به تفکیک هر بچ (هر بچ می‌تواند فیلدهای کاملاً مستقل داشته باشد)
  const [activeKeysByBatch, setActiveKeysByBatch] = useState<
    Record<number, Set<keyof ProcessChartPoint>>
  >({});

  // وضعیت باز/بسته بودن آکاردئون هر بچ در پنل انتخاب شاخص‌ها
  const [expandedBatchIds, setExpandedBatchIds] = useState<Set<number>>(new Set());
  // وضعیت جمع‌شدن دسته‌بندی‌ها در هر بچ (کلید: `${batchId}__${categoryId}`)
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());

  // ذخیره رنگ‌های سفارشی در localStorage
  useEffect(() => {
    try {
      localStorage.setItem(COLOR_STORAGE_KEY, JSON.stringify(customColors));
    } catch {
      // ignore storage quota errors
    }
  }, [customColors]);

  // ذخیره وضعیت جمع‌شدن پنل و ریسایز خودکار نمودار ECharts
  useEffect(() => {
    try {
      localStorage.setItem(PANEL_STORAGE_KEY, String(isPanelCollapsed));
    } catch {
      // ignore
    }
    const timer = setTimeout(() => {
      echartsRef.current?.getEchartsInstance()?.resize();
    }, 260);
    return () => clearTimeout(timer);
  }, [isPanelCollapsed]);

  // بستن دراپ‌دان بچ‌ها و کالرپیکر با کلیک بیرون
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (batchDropdownRef.current && !batchDropdownRef.current.contains(e.target as Node)) {
        setIsBatchDropdownOpen(false);
      }
      setOpenColorPicker(null);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // ۱. واکشی لیست بچ‌ها به تفکیک راکتور (مرتب‌شده نزولی بر اساس تاریخ بچ: ۱۴۰۵ سپس ۱۴۰۴ و...)
  const {
    data: rawBatches = [],
    isLoading: isBatchesLoading,
    refetch: refetchBatches,
  } = useBatches(selectedReactorId);

  // تضمین مرتب‌سازی نزولی بر اساس تاریخ بچ (جدیدترین سال و تاریخ ابتدا)
  const batches = useMemo<BatchFilterItem[]>(() => {
    return [...rawBatches].sort((a, b) => {
      const dateA = a.startDate ? new Date(a.startDate).getTime() : a.endDate ? new Date(a.endDate).getTime() : 0;
      const dateB = b.startDate ? new Date(b.startDate).getTime() : b.endDate ? new Date(b.endDate).getTime() : 0;
      if (dateB !== dateA) return dateB - dateA;
      return b.batchId - a.batchId;
    });
  }, [rawBatches]);

  // فیلتر جستجوی بچ‌ها در دراپ‌دان
  const filteredBatches = useMemo(() => {
    const q = batchSearch.trim();
    if (!q) return batches;
    return batches.filter(
      (b) =>
        String(b.batchNumber).includes(q) ||
        (b.startDateShamsi && b.startDateShamsi.includes(q)) ||
        (b.endDateShamsi && b.endDateShamsi.includes(q))
    );
  }, [batches, batchSearch]);

  // به‌روزرسانی خودکار بچ پیش‌فرض هنگام تغییر راکتور یا اولین بارگذاری
  useEffect(() => {
    if (batches.length > 0) {
      const validSelected = selectedBatchIds.filter((id) => batches.some((b) => b.batchId === id));
      if (validSelected.length === 0) {
        // انتخاب جدیدترین بچ دارای لاگ (بر اساس تاریخ بچ)
        const newestBatch = batches.find((b) => b.logCount > 0) || batches[0];
        setSelectedBatchIds([newestBatch.batchId]);
        setFromDateShamsi('');
        setToDateShamsi('');
      } else if (validSelected.length !== selectedBatchIds.length) {
        setSelectedBatchIds(validSelected);
      }
    }
  }, [batches]);

  const isMultiBatchMode = selectedBatchIds.length > 1;

  // هنگام ورود به حالت مقایسه چندبچ، محور افقی به صورت هوشمند روی «گام فرآیند» برای هم‌پوشانی دقیق قرار می‌گیرد
  const prevBatchCountRef = useRef<number>(1);
  useEffect(() => {
    if (selectedBatchIds.length > 1 && prevBatchCountRef.current <= 1 && xAxisMode === 'dateTime') {
      setXAxisMode('step');
    } else if (selectedBatchIds.length === 1 && prevBatchCountRef.current > 1 && xAxisMode === 'step') {
      setXAxisMode('dateTime');
    }
    prevBatchCountRef.current = selectedBatchIds.length;
  }, [selectedBatchIds.length, xAxisMode]);

  // ۲. واکشی موازی و کش‌شده داده‌های تمام بچ‌های انتخابی
  const {
    dataByBatch,
    isLoading: isDataLoading,
    isFetching: isDataFetching,
    isError,
    refetchAll: refetchData,
  } = useMultiBatchProcessChartData(
    selectedBatchIds,
    selectedReactorId,
    fromDateShamsi || undefined,
    toDateShamsi || undefined
  );

  // اطلاعات متادیتای بچ‌های انتخابی
  const selectedBatchInfos = useMemo(() => {
    return selectedBatchIds
      .map((id) => batches.find((b) => b.batchId === id))
      .filter((b): b is BatchFilterItem => Boolean(b));
  }, [selectedBatchIds, batches]);

  // تجمیع تمام نقاط لاگ برای جدول خام و خروجی CSV
  const allChartPoints = useMemo<ProcessChartPoint[]>(() => {
    const list: ProcessChartPoint[] = [];
    selectedBatchIds.forEach((id) => {
      const pts = dataByBatch.get(id);
      if (pts && pts.length > 0) {
        list.push(...pts);
      }
    });
    return list;
  }, [selectedBatchIds, dataByBatch]);

  const toggleBatchSelection = (batchId: number) => {
    setSelectedBatchIds((prev) => {
      if (prev.includes(batchId)) {
        if (prev.length === 1) {
          toast.warning('حداقل یک بچ باید برای نمایش نمودار انتخاب شده باشد.', 'انتخاب بچ');
          return prev;
        }
        return prev.filter((id) => id !== batchId);
      }
      if (prev.length >= 6) {
        toast.warning('حداکثر ۶ بچ را می‌توانید به صورت همزمان مقایسه کنید.', 'محدودیت مقایسه');
        return prev;
      }
      return [...prev, batchId];
    });
  };

  // همگام‌سازی خودکار شاخص‌های هر بچ هنگام انتخاب بچ جدید + باز کردن خودکار آکاردئون بچ جدید
  useEffect(() => {
    if (selectedBatchIds.length === 0) return;

    setActiveKeysByBatch((prev) => {
      let changed = false;
      const next: Record<number, Set<keyof ProcessChartPoint>> = { ...prev };

      // یافتن اولین بچ موجود دارای شاخص فعال برای الگوبرداری هوشمند هنگام افزودن بچ جدید
      const templateBatchId = selectedBatchIds.find(
        (id) => prev[id] && prev[id].size > 0
      );
      const templateKeys = templateBatchId
        ? Array.from(prev[templateBatchId])
        : DEFAULT_METRIC_KEYS;

      selectedBatchIds.forEach((id) => {
        if (!next[id]) {
          next[id] = new Set(templateKeys);
          changed = true;
        }
      });

      return changed ? next : prev;
    });

    setExpandedBatchIds((prev) => {
      let changed = false;
      const next = new Set(prev);
      selectedBatchIds.forEach((id) => {
        if (!next.has(id)) {
          next.add(id);
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [selectedBatchIds]);

  const getBatchActiveKeys = useCallback(
    (batchId: number): Set<keyof ProcessChartPoint> => {
      return activeKeysByBatch[batchId] ?? new Set<keyof ProcessChartPoint>();
    },
    [activeKeysByBatch]
  );

  // محاسبه رنگ یکتا و قابل تفکیک برای هر سری (ترکیب بچ + شاخص)
  const getMetricDisplayColor = useCallback(
    (metric: MetricConfig) => {
      return customColors[metric.key] || metric.color;
    },
    [customColors]
  );

  const activeSeriesList = useMemo<ActiveSeriesDescriptor[]>(() => {
    const result: ActiveSeriesDescriptor[] = [];
    const usedColors = new Set<string>();

    selectedBatchInfos.forEach((batch, bIdx) => {
      const batchKeys = activeKeysByBatch[batch.batchId];
      if (!batchKeys || batchKeys.size === 0) return;

      const batchActiveMetrics = AVAILABLE_METRICS.filter((m) => batchKeys.has(m.key));
      batchActiveMetrics.forEach((metric, mIdx) => {
        const seriesKey = isMultiBatchMode ? `${batch.batchId}__${metric.key}` : String(metric.key);

        // رنگ پیش‌فرض با تضمین عدم تکرار بین بچ‌ها و شاخص‌ها
        let defaultColor = customColors[metric.key] || metric.color;
        if (usedColors.has(defaultColor.toLowerCase())) {
          const paletteStart = (bIdx * 5 + mIdx * 3) % DISTINCT_SERIES_PALETTE.length;
          let picked = DISTINCT_SERIES_PALETTE[paletteStart];
          for (let offset = 0; offset < DISTINCT_SERIES_PALETTE.length; offset++) {
            const candidate = DISTINCT_SERIES_PALETTE[(paletteStart + offset) % DISTINCT_SERIES_PALETTE.length];
            if (!usedColors.has(candidate.toLowerCase())) {
              picked = candidate;
              break;
            }
          }
          defaultColor = picked;
        }

        const resolvedColor = customColors[seriesKey] || defaultColor;
        usedColors.add(resolvedColor.toLowerCase());

        const label = isMultiBatchMode
          ? `${metric.label} — بچ ${batch.batchNumber}`
          : metric.label;

        result.push({
          seriesKey,
          batchId: batch.batchId,
          batchNumber: batch.batchNumber,
          reactorId: batch.reactorId,
          metric,
          label,
          color: resolvedColor,
          defaultColor,
          batchIndex: bIdx,
        });
      });
    });

    return result;
  }, [selectedBatchInfos, activeKeysByBatch, isMultiBatchMode, customColors]);

  // نگاشت سریع (batchId__metricKey -> ActiveSeriesDescriptor) برای همگام‌سازی رنگ در پنل انتخابگر
  const activeSeriesByBatchAndMetric = useMemo(() => {
    const map = new Map<string, ActiveSeriesDescriptor>();
    activeSeriesList.forEach((s) => {
      map.set(`${s.batchId}__${s.metric.key}`, s);
    });
    return map;
  }, [activeSeriesList]);

  const handleOpenColorPicker = (
    e: React.MouseEvent,
    colorKey: string,
    label: string,
    defaultColor: string
  ) => {
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const pickerWidth = 272;
    const pickerHeight = 400;
    const top = Math.min(window.innerHeight - pickerHeight - 16, Math.max(12, rect.bottom + 8));
    const left = Math.min(window.innerWidth - pickerWidth - 16, Math.max(12, rect.left - pickerWidth / 2 + rect.width / 2));

    setOpenColorPicker((prev) =>
      prev?.colorKey === colorKey
        ? null
        : {
            colorKey,
            label,
            defaultColor,
            top,
            left,
          }
    );
  };

  const handleColorChange = (colorKey: string, hex: string) => {
    setCustomColors((prev) => ({
      ...prev,
      [colorKey]: hex,
    }));
  };

  const handleResetSingleColor = (colorKey: string) => {
    setCustomColors((prev) => {
      const next = { ...prev };
      delete next[colorKey];
      return next;
    });
  };

  const handleResetAllColors = () => {
    setCustomColors({});
    toast.info('تمام رنگ‌های سفارشی به حالت پیش‌فرض بازگردانی شدند.', 'بازنشانی رنگ‌ها');
  };

  // متد ثبت رکورد واقعی در جدول dbo.BatchProductionLog پایگاه داده
  const handleInsertSampleLog = async (customSpeed?: number) => {
    setIsInserting(true);
    try {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      const speed = customSpeed ?? Math.floor(Math.random() * 800) + 4100;
      const acid = Number((Math.random() * 0.15 + 0.22).toFixed(2));
      const agSpeed = Math.floor(Math.random() * 120) + 320;
      const temp = Number((Math.random() * 3 + 77.5).toFixed(1));

      const payload = {
        batchId: selectedBatchIds[0] ?? (selectedReactorId === 2 ? 400039 : 400035),
        reactorId: selectedReactorId ?? 1,
        inspectionTime: timeStr,
        productSpeed: speed,
        productAmount: 18500,
        agSpeed: agSpeed,
        agAmount: 1250,
        distillationTopTemp: temp,
        reactorPressure: 0.85,
        acidNumber: acid,
        productDegree: 99.2,
        description: `ثبت اتوماتیک نبض زنده در ساعت ${timeStr}`,
      };

      await axios.post('/api/chart/log', payload);
      toast.success(
        `رکورد جدید با سرعت ${speed.toLocaleString()} L/h با موفقیت در دیتابیس ثبت شد و به نمودار اضافه گردید.`,
        'ثبت موفقیت‌آمیز در دیتابیس'
      );
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'خطا در ثبت لاگ در پایگاه داده', 'خطای دیتابیس');
    } finally {
      setIsInserting(false);
    }
  };

  const toggleMetricForBatch = (batchId: number, key: keyof ProcessChartPoint) => {
    setActiveKeysByBatch((prev) => {
      const current = new Set(prev[batchId] ?? []);
      if (current.has(key)) {
        current.delete(key);
      } else {
        current.add(key);
      }
      return {
        ...prev,
        [batchId]: current,
      };
    });
  };

  const selectCategoryAllForBatch = (batchId: number, cat: 'product' | 'temp' | 'pressure' | 'chemistry') => {
    const catKeys = AVAILABLE_METRICS.filter((m) => m.category === cat).map((m) => m.key);
    setActiveKeysByBatch((prev) => {
      const next = new Set(prev[batchId] ?? []);
      catKeys.forEach((k) => next.add(k));
      return { ...prev, [batchId]: next };
    });
  };

  const unselectCategoryAllForBatch = (batchId: number, cat: 'product' | 'temp' | 'pressure' | 'chemistry') => {
    const catKeys = AVAILABLE_METRICS.filter((m) => m.category === cat).map((m) => m.key);
    setActiveKeysByBatch((prev) => {
      const next = new Set(prev[batchId] ?? []);
      catKeys.forEach((k) => next.delete(k));
      return { ...prev, [batchId]: next };
    });
  };

  const clearBatchMetrics = (batchId: number) => {
    setActiveKeysByBatch((prev) => ({
      ...prev,
      [batchId]: new Set<keyof ProcessChartPoint>(),
    }));
  };

  const applyBatchMetricsToAll = (sourceBatchId: number, batchNumber: number) => {
    const sourceKeys = Array.from(activeKeysByBatch[sourceBatchId] ?? []);
    setActiveKeysByBatch((prev) => {
      const next = { ...prev };
      selectedBatchIds.forEach((id) => {
        next[id] = new Set(sourceKeys);
      });
      return next;
    });
    toast.info(`شاخص‌های انتخابی بچ ${batchNumber} روی تمام بچ‌های انتخاب‌شده اعمال شد.`, 'کپی شاخص‌ها');
  };

  const toggleBatchAccordion = (batchId: number) => {
    setExpandedBatchIds((prev) => {
      const next = new Set(prev);
      if (next.has(batchId)) next.delete(batchId);
      else next.add(batchId);
      return next;
    });
  };

  const toggleAllBatchAccordions = () => {
    const allExpanded = selectedBatchInfos.every((b) => expandedBatchIds.has(b.batchId));
    if (allExpanded) {
      setExpandedBatchIds(new Set());
    } else {
      setExpandedBatchIds(new Set(selectedBatchInfos.map((b) => b.batchId)));
    }
  };

  const toggleCategoryCollapse = (batchId: number, catId: string) => {
    const key = `${batchId}__${catId}`;
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // دسته‌بندی فیلدها برای انتخابگر
  const categories = useMemo(() => {
    return [
      { id: 'product', title: 'محصول و آبگیری (AZG & AG)', icon: Droplets, color: 'text-amber-500' },
      { id: 'temp', title: 'دماهای فرآیند (°C)', icon: Thermometer, color: 'text-pink-500' },
      { id: 'pressure', title: 'فشارهای سیستم (bar)', icon: Gauge, color: 'text-blue-500' },
      { id: 'chemistry', title: 'شاخص‌های کیفی و خوراک', icon: FlaskConical, color: 'text-emerald-500' },
    ] as const;
  }, []);

  // محاسبه خلاصه آماری به تفکیک هر سری فعال (هر بچ و شاخص انتخابی آن به صورت دقیق و مجزا)
  const metricStats = useMemo(() => {
    if (!activeSeriesList.length) return [];
    return activeSeriesList
      .map((s) => {
        const pts = dataByBatch.get(s.batchId) ?? [];
        if (!pts.length) return null;

        const values = pts.map((p) => Number(p[s.metric.key]) || 0);
        const min = Math.min(...values);
        const max = Math.max(...values);
        const avg = values.reduce((a, b) => a + b, 0) / (values.length || 1);
        const nonZero = values.filter((v) => v > 0);
        const operating = nonZero.length > 0 ? nonZero[nonZero.length - 1] : values[values.length - 1] || 0;
        const last = values[values.length - 1] || 0;

        let IconComponent = Activity;
        if (s.metric.category === 'product') IconComponent = Droplets;
        else if (s.metric.category === 'temp') IconComponent = Thermometer;
        else if (s.metric.category === 'pressure') IconComponent = Gauge;
        else if (s.metric.category === 'chemistry') IconComponent = FlaskConical;

        return {
          ...s.metric,
          seriesKey: s.seriesKey,
          batchId: s.batchId,
          batchNumber: s.batchNumber,
          batchIndex: s.batchIndex,
          color: s.color,
          min: min.toFixed(2),
          max: max.toFixed(2),
          avg: avg.toFixed(2),
          last: last.toFixed(2),
          operating: operating.toFixed(2),
          IconComponent,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [activeSeriesList, dataByBatch]);

  // تنظیمات جامع ECharts با پشتیبانی کامل از مقایسه چندبچ همزمان و انتخاب مستقل فیلدها برای هر بچ
  const chartOption = useMemo(() => {
    if (!allChartPoints.length || !activeSeriesList.length) return {};

    // فهرست یکتای شاخص‌هایی که حداقل در یکی از بچ‌ها انتخاب شده‌اند
    const activeMetricKeySet = new Set(activeSeriesList.map((s) => s.metric.key));
    const activeMetricList = AVAILABLE_METRICS.filter((m) => activeMetricKeySet.has(m.key));

    // بچ‌هایی که حداقل یک سری فعال دارند
    const activeBatchIds = Array.from(new Set(activeSeriesList.map((s) => s.batchId)));

    // ساخت محور X و نگاشت داده‌های هر سری
    let xLabels: string[] = [];
    // نگاشت نقطه دقیق هر سری در هر ایندکس محور X برای نمایش اطلاعات کامل در هاور موس
    const pointLookupBySeries = new Map<string, (ProcessChartPoint | null)[]>();

    if (!isMultiBatchMode) {
      const pts = dataByBatch.get(selectedBatchIds[0]) ?? [];
      xLabels = pts.map((p, idx) => {
        if (xAxisMode === 'time') return p.inspectionTime || `نقطه ${idx + 1}`;
        if (xAxisMode === 'step') return `گام #${idx + 1}`;
        return `${p.logDateShamsi} ${p.inspectionTime}`;
      });
      activeSeriesList.forEach((s) => {
        pointLookupBySeries.set(s.seriesKey, pts);
      });
    } else if (xAxisMode === 'step') {
      // حالت هم‌ترازی بر اساس گام فرآیند: بچ‌های مختلف دقیقاً روی هم منطبق می‌شوند
      let maxLen = 0;
      activeBatchIds.forEach((id) => {
        const len = dataByBatch.get(id)?.length ?? 0;
        if (len > maxLen) maxLen = len;
      });
      xLabels = Array.from({ length: maxLen }, (_, idx) => `گام #${idx + 1}`);
      activeSeriesList.forEach((s) => {
        const pts = dataByBatch.get(s.batchId) ?? [];
        const aligned: (ProcessChartPoint | null)[] = Array.from({ length: maxLen }, (_, idx) => pts[idx] ?? null);
        pointLookupBySeries.set(s.seriesKey, aligned);
      });
    } else {
      // حالت خط زمانی (dateTime یا time): اتحاد مرتب‌شده برچسب‌های زمانی بچ‌های دارای سری فعال
      const labelSet = new Set<string>();
      const batchMaps = new Map<number, Map<string, ProcessChartPoint>>();

      activeBatchIds.forEach((id) => {
        const pts = dataByBatch.get(id) ?? [];
        const m = new Map<string, ProcessChartPoint>();
        pts.forEach((p, idx) => {
          const lbl =
            xAxisMode === 'time'
              ? p.inspectionTime || `نقطه ${idx + 1}`
              : `${p.logDateShamsi} ${p.inspectionTime}`;
          labelSet.add(lbl);
          m.set(lbl, p);
        });
        batchMaps.set(id, m);
      });

      xLabels = Array.from(labelSet).sort();
      activeSeriesList.forEach((s) => {
        const m = batchMaps.get(s.batchId);
        const aligned = xLabels.map((lbl) => m?.get(lbl) ?? null);
        pointLookupBySeries.set(s.seriesKey, aligned);
      });
    }

    // محورهای Y: یک محور مستقل به ازای هر شاخص یکتا (در حالت Multi-Axis)
    let yAxes: any[] = [];
    const metricToAxisIndex = new Map<string, number>();

    if (multiAxis) {
      yAxes = activeMetricList.map((m, index) => {
        metricToAxisIndex.set(String(m.key), index);
        const isRight = index % 2 === 1;
        const firstSeriesForMetric = activeSeriesList.find((s) => s.metric.key === m.key);
        const axisColor = firstSeriesForMetric ? firstSeriesForMetric.color : getMetricDisplayColor(m);
        return {
          type: 'value',
          name: `${m.label} (${m.unit})`,
          nameTextStyle: {
            color: axisColor,
            fontSize: 10,
            fontFamily: 'BYekan',
            padding: [0, isRight ? 10 : 0, 0, isRight ? 0 : 10],
          },
          position: isRight ? 'right' : 'left',
          offset: Math.floor(index / 2) * 58,
          axisLine: {
            show: true,
            lineStyle: { color: axisColor, width: 1.5 },
          },
          splitLine: {
            show: index === 0,
            lineStyle: { color: '#e2e8f0', type: 'dashed' },
          },
          axisLabel: {
            color: '#64748b',
            fontSize: 10,
            fontFamily: 'BYekan',
          },
        };
      });
    } else {
      yAxes = [
        {
          type: 'value',
          axisLine: { show: true, lineStyle: { color: '#94a3b8' } },
          splitLine: { show: true, lineStyle: { color: '#e2e8f0', type: 'dashed' } },
          axisLabel: { color: '#64748b', fontFamily: 'BYekan' },
        },
      ];
    }

    // تولید سری‌های نمودار با رنگ یکتا، سمبل متمایز و استایل خط واضح برای هر بچ
    const series = activeSeriesList.map((s) => {
      const alignedPoints = pointLookupBySeries.get(s.seriesKey) ?? [];
      const dataValues = alignedPoints.map((pt) => (pt ? Number(pt[s.metric.key]) || 0 : null));
      const yAxisIdx = multiAxis ? (metricToAxisIndex.get(String(s.metric.key)) ?? 0) : 0;

      const baseSeries: any = {
        name: s.label,
        type: chartType === 'area' ? 'line' : chartType,
        yAxisIndex: yAxisIdx,
        data: dataValues,
        smooth: smoothCurves,
        connectNulls: true,
        itemStyle: { color: s.color },
        symbol: xLabels.length > 60 ? 'none' : BATCH_SYMBOLS[s.batchIndex % BATCH_SYMBOLS.length],
        symbolSize: isMultiBatchMode ? 7 : 6,
        emphasis: {
          focus: 'series',
          lineStyle: { width: 3.5 },
        },
      };

      if (chartType === 'area') {
        baseSeries.areaStyle = {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${s.color}66` },
              { offset: 1, color: `${s.color}05` },
            ],
          },
        };
      }

      if (chartType === 'line' || chartType === 'area') {
        baseSeries.lineStyle = {
          width: 2.5,
          color: s.color,
          type: isMultiBatchMode && s.batchIndex === 1 ? 'solid' : isMultiBatchMode && s.batchIndex >= 2 ? 'dashed' : 'solid',
        };
      }

      return baseSeries;
    });

    const axisCount = multiAxis ? activeMetricList.length : 1;

    return {
      backgroundColor: '#ffffff',
      animationDuration: 600,
      grid: {
        top: 58,
        right: multiAxis ? Math.max(72, Math.ceil(axisCount / 2) * 58) : 50,
        bottom: 72,
        left: multiAxis ? Math.max(72, Math.ceil(axisCount / 2) * 58) : 55,
        containLabel: false,
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'cross',
          label: {
            backgroundColor: '#0f172a',
            fontFamily: 'BYekan',
          },
        },
        backgroundColor: 'rgba(15, 23, 42, 0.96)',
        borderColor: '#334155',
        borderWidth: 1,
        padding: [12, 14],
        textStyle: {
          color: '#f8fafc',
          fontFamily: 'BYekan',
          fontSize: 12,
        },
        formatter: (params: any) => {
          if (!params || !params.length) return '';
          const dataIndex = params[0].dataIndex;
          const axisLabel = params[0].axisValueLabel || '';

          let headerHtml = '';
          if (!isMultiBatchMode) {
            const pt = (dataByBatch.get(selectedBatchIds[0]) ?? [])[dataIndex];
            if (pt) {
              headerHtml = `<div style="font-weight:bold; color:#fbbf24; margin-bottom:6px; font-size:12px; border-bottom:1px solid #334155; padding-bottom:5px;">
                راکتور ${pt.reactorId === 1 ? '۳' : pt.reactorId === 2 ? '۴' : pt.reactorId} | بچ ${pt.batchNumber} | تاریخ ${pt.logDateShamsi} (ساعت ${pt.inspectionTime})
              </div>`;
            }
          } else {
            headerHtml = `<div style="font-weight:bold; color:#fbbf24; margin-bottom:7px; font-size:12px; border-bottom:1px solid #334155; padding-bottom:5px; display:flex; justify-content:space-between; gap:12px;">
              <span>مقایسه همزمان بچ‌ها</span>
              <span style="color:#94a3b8; font-size:11px;">${axisLabel}</span>
            </div>`;
          }

          let rowsHtml = '';
          params.forEach((item: any) => {
            if (item.value === null || item.value === undefined) return;
            const desc = activeSeriesList.find((s) => s.label === item.seriesName);
            const pt = desc ? (pointLookupBySeries.get(desc.seriesKey)?.[dataIndex] ?? null) : null;
            const unit = desc ? desc.metric.unit : '';

            const subMeta =
              isMultiBatchMode && pt
                ? `<span style="color:#94a3b8; font-size:10px; margin-right:6px;">(${pt.logDateShamsi} - ${pt.inspectionTime})</span>`
                : '';

            rowsHtml += `<div style="display:flex; justify-content:space-between; align-items:center; gap:18px; margin:4px 0; font-size:11.5px;">
              <span style="display:flex; align-items:center; gap:6px;">
                <span style="display:inline-block; width:9px; height:9px; border-radius:50%; background:${item.color}; box-shadow:0 0 0 2px rgba(255,255,255,0.2);"></span>
                <span style="color:#e2e8f0; font-weight:600;">${item.seriesName}</span>
                ${subMeta}
              </span>
              <strong style="color:#ffffff; font-family:monospace; font-size:12px;">${Number(item.value).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${unit}</strong>
            </div>`;
          });

          if (!isMultiBatchMode) {
            const pt = (dataByBatch.get(selectedBatchIds[0]) ?? [])[dataIndex];
            if (pt?.description) {
              rowsHtml += `<div style="color:#cbd5e1; font-size:10px; margin-top:6px; padding-top:5px; border-top:1px dashed #334155; max-width:280px;">
                توضیحات: ${pt.description}
              </div>`;
            }
          }

          return headerHtml + rowsHtml;
        },
      },
      legend: {
        top: 8,
        type: 'scroll',
        textStyle: {
          fontFamily: 'BYekan',
          color: '#334155',
          fontSize: 11,
        },
      },
      xAxis: {
        type: 'category',
        data: xLabels,
        boundaryGap: chartType === 'bar',
        axisLine: { lineStyle: { color: '#94a3b8' } },
        axisLabel: {
          color: '#475569',
          fontFamily: 'BYekan',
          fontSize: 10,
          rotate: xAxisMode === 'dateTime' ? 28 : 0,
        },
      },
      yAxis: yAxes,
      dataZoom: [
        {
          type: 'slider',
          show: true,
          xAxisIndex: [0],
          start: 0,
          end: 100,
          bottom: 8,
          height: 22,
          borderColor: '#e2e8f0',
          fillerColor: 'rgba(245, 158, 11, 0.15)',
          handleStyle: { color: '#f59e0b' },
          textStyle: { color: '#64748b', fontFamily: 'BYekan', fontSize: 10 },
        },
        {
          type: 'inside',
          xAxisIndex: [0],
          zoomOnMouseWheel: true,
        },
      ],
      series,
    };
  }, [
    allChartPoints,
    activeSeriesList,
    dataByBatch,
    selectedBatchIds,
    isMultiBatchMode,
    xAxisMode,
    chartType,
    multiAxis,
    smoothCurves,
    getMetricDisplayColor,
  ]);

  // ذخیره تصویر چارت با کیفیت بالا
  const handleExportImage = () => {
    const inst = echartsRef.current?.getEchartsInstance();
    if (!inst) return;
    const url = inst.getDataURL({
      pixelRatio: 2,
      backgroundColor: '#ffffff',
    });
    const batchSuffix = selectedBatchInfos.map((b) => b.batchNumber).join('_') || 'Report';
    const a = document.createElement('a');
    a.href = url;
    a.download = `HalalSazan_ProcessChart_Batch_${batchSuffix}.png`;
    a.click();
    toast.success('تصویر نمودار با رزولوشن بالا دانلود گردید.', 'دانلود تصویر');
  };

  // خروجی CSV از نقاط داده فیلتر شده
  const handleExportCSV = () => {
    if (!allChartPoints.length) {
      toast.warning('داده‌ای برای خروجی اکسل وجود ندارد.', 'هشدار');
      return;
    }
    const headers = [
      'ردیف',
      'راکتور',
      'شماره بچ',
      'تاریخ شمسی',
      'ساعت',
      'سرعت AZG',
      'حجم AZG',
      'سرعت AG',
      'حجم AG',
      'دمای ستون',
      'فشار راکتور',
      'عدد اسیدی',
      'اپراتور',
    ];
    const rows = allChartPoints.map((p, idx) => [
      idx + 1,
      p.reactorId === 1 ? 'راکتور ۳' : 'راکتور ۴',
      p.batchNumber,
      p.logDateShamsi,
      p.inspectionTime,
      p.productSpeed,
      p.productAmount,
      p.agSpeed,
      p.agAmount,
      p.distillationTopTemp,
      p.reactorPressure,
      p.acidNumber,
      p.operatorName,
    ]);

    const csvContent =
      '\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.map((val) => `"${val}"`).join(','))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const batchSuffix = selectedBatchInfos.map((b) => b.batchNumber).join('_') || 'Data';
    link.href = url;
    link.download = `Chemical_Batch_${batchSuffix}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('فایل گزارش CSV با موفقیت تولید و دانلود شد.', 'خروجی اکسل');
  };

  const handleRefresh = () => {
    refetchBatches();
    refetchData();
    toast.info('داده‌های پروسیجر با موفقیت بازخوانی شدند.', 'به‌روزرسانی');
  };

  const hasCustomColors = Object.keys(customColors).length > 0;

  return (
    <div className="flex flex-col gap-4 pb-10">
      {/* هدر صفحه */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 bg-gradient-to-r from-white via-slate-50/80 to-white border border-slate-200/90 rounded-2xl shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center text-white shadow-lg shadow-amber-500/25 ring-4 ring-amber-500/10 shrink-0">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg font-black text-slate-900 font-title tracking-tight">
                استودیو تحلیل و نمودارساز پیشرفته فرآیند
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                دیتابیس زنده HalalSazan
              </span>
              {isMultiBatchMode && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-indigo-50 text-indigo-700 border border-indigo-200">
                  <GitCompare className="w-3.5 h-3.5" />
                  مقایسه همزمان {selectedBatchIds.length} بچ
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">
              ترسیم داینامیک، مقایسه همزمان چند بچ و شخصی‌سازی رنگ‌بندی پارامترهای فرآیند استریفیکاسیون
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-700 text-xs font-bold transition-all shadow-2xs hover:border-slate-300 hover:shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>خروجی CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportImage}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-700 text-xs font-bold transition-all shadow-2xs hover:border-slate-300 hover:shadow-xs cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5 text-slate-600" />
            <span>دانلود تصویر</span>
          </button>

          <div
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
              isPulsing
                ? 'bg-emerald-500 text-white border-emerald-400 shadow-lg shadow-emerald-500/50 scale-105'
                : 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40'
            }`}
            title={
              isSignalRConnected
                ? 'اتصال بلادرنگ SignalR با SQL Server فعال است.'
                : 'در حال برقراری اتصال به هاب...'
            }
          >
            <Activity className={`w-4 h-4 ${isPulsing ? 'animate-bounce text-white' : 'text-emerald-400'}`} />
            <span className="flex items-center gap-1.5">
              <span>{isPulsing ? 'ثبت جدید شناسایی شد!' : 'نبض زنده'}</span>
              <span className={`w-2 h-2 rounded-full ${isPulsing ? 'bg-white' : 'bg-emerald-400 animate-ping'}`} />
            </span>
          </div>

          <button
            type="button"
            disabled={isInserting}
            onClick={() => handleInsertSampleLog()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black transition-all shadow-md shadow-emerald-600/25 cursor-pointer disabled:opacity-50"
          >
            <Plus className={`w-4 h-4 ${isInserting ? 'animate-spin' : ''}`} />
            <span>{isInserting ? 'در حال ثبت...' : 'ثبت تست نبض'}</span>
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-black transition-all shadow-md shadow-amber-500/25 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isDataFetching ? 'animate-spin' : ''}`} />
            <span>بازخوانی</span>
          </button>
        </div>
      </div>

      {/* نوار فیلتر آبشاری: انتخاب راکتور -> انتخاب چندگانه بچ (مرتب بر اساس تاریخ) -> بازه زمانی شمسی */}
      <div className="p-4 bg-white/95 backdrop-blur-xs border border-slate-200/90 rounded-2xl shadow-xs flex flex-col gap-3">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-black text-slate-800">
            <div className="w-6 h-6 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-600">
              <Filter className="w-3.5 h-3.5" />
            </div>
            <span>فیلتر آبشاری راکتور و مقایسه چندبچ (مرتب‌شده بر اساس تاریخ بچ)</span>
          </div>
          {selectedBatchInfos.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {selectedBatchInfos.map((b, idx) => (
                <span
                  key={b.batchId}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border shadow-2xs bg-slate-50 text-slate-800 border-slate-200"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: BATCH_ACCENT_COLORS[idx % BATCH_ACCENT_COLORS.length] }}
                  />
                  <span>
                    بچ {b.batchNumber}
                    {b.startDateShamsi ? ` (${b.startDateShamsi})` : ''}
                  </span>
                  {selectedBatchInfos.length > 1 && (
                    <button
                      type="button"
                      onClick={() => toggleBatchSelection(b.batchId)}
                      className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                      title="حذف از مقایسه"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          {/* ۱. انتخاب راکتور */}
          <div className="md:col-span-3">
            <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
              انتخاب واحد واکنش (راکتور)
            </label>
            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => setSelectedReactorId(undefined)}
                className={`py-1.5 text-center text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  selectedReactorId === undefined
                    ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-xs font-black'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                همه
              </button>
              <button
                type="button"
                onClick={() => setSelectedReactorId(1)}
                className={`py-1.5 text-center text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  selectedReactorId === 1
                    ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-xs font-black'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                راکتور ۳
              </button>
              <button
                type="button"
                onClick={() => setSelectedReactorId(2)}
                className={`py-1.5 text-center text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  selectedReactorId === 2
                    ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-xs font-black'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                راکتور ۴
              </button>
            </div>
          </div>

          {/* ۲. دراپ‌دان چندانتخابی بچ‌ها با چک‌باکس و مرتب‌سازی بر اساس تاریخ */}
          <div className="md:col-span-4 relative" ref={batchDropdownRef}>
            <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
              انتخاب بچ‌ها (تک‌انتخابی یا مقایسه چندبچ همزمان)
            </label>
            <button
              type="button"
              disabled={isBatchesLoading}
              onClick={() => setIsBatchDropdownOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 bg-slate-50 hover:bg-white border border-slate-200/90 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2 truncate">
                <Layers className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="truncate">
                  {selectedBatchInfos.length === 0
                    ? 'انتخاب بچ...'
                    : selectedBatchInfos.length === 1
                    ? `بچ ${selectedBatchInfos[0].batchNumber} (راکتور ${selectedBatchInfos[0].reactorId === 1 ? '۳' : '۴'}) ${selectedBatchInfos[0].startDateShamsi ? `[${selectedBatchInfos[0].startDateShamsi}]` : ''}`
                    : `${selectedBatchInfos.length} بچ انتخاب شده: ${selectedBatchInfos.map((b) => `بچ ${b.batchNumber}`).join('، ')}`}
                </span>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                  isBatchDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* منوی بازشونده چک‌باکس‌دار بچ‌ها */}
            {isBatchDropdownOpen && (
              <div className="absolute right-0 left-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-2xl z-40 overflow-hidden">
                {/* نوار جستجو و دکمه انتخاب جدیدترین */}
                <div className="p-2.5 border-b border-slate-100 bg-slate-50/80 flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={batchSearch}
                      onChange={(e) => setBatchSearch(e.target.value)}
                      placeholder="جستجوی شماره بچ یا سال (مثلاً 1405 یا 34)..."
                      className="w-full pr-8 pl-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  {selectedBatchIds.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const newest = batches.find((b) => b.logCount > 0) || batches[0];
                        if (newest) setSelectedBatchIds([newest.batchId]);
                      }}
                      className="px-2 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      فقط جدیدترین
                    </button>
                  )}
                </div>

                {/* لیست بچ‌ها با چک‌باکس (مرتب بر اساس تاریخ بچ نزولی) */}
                <div className="max-h-72 overflow-y-auto p-1.5 space-y-1">
                  {filteredBatches.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">بچی با این مشخصات یافت نشد.</div>
                  ) : (
                    filteredBatches.map((b) => {
                      const selIdx = selectedBatchIds.indexOf(b.batchId);
                      const isSelected = selIdx !== -1;
                      const yearPrefix = b.startDateShamsi ? b.startDateShamsi.split('/')[0] : '';

                      return (
                        <div
                          key={b.batchId}
                          onClick={() => toggleBatchSelection(b.batchId)}
                          className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl cursor-pointer transition-all select-none ${
                            isSelected
                              ? 'bg-amber-50/90 border border-amber-200 text-slate-900'
                              : 'hover:bg-slate-50 border border-transparent text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-4 h-4 rounded-md flex items-center justify-center border transition-all shrink-0 ${
                                isSelected
                                  ? 'border-transparent text-white shadow-2xs'
                                  : 'border-slate-300 bg-white'
                              }`}
                              style={
                                isSelected
                                  ? { backgroundColor: BATCH_ACCENT_COLORS[selIdx % BATCH_ACCENT_COLORS.length] }
                                  : {}
                              }
                            >
                              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-black text-slate-900">بچ {b.batchNumber}</span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">
                                  راکتور {b.reactorId === 1 ? '۳' : '۴'}
                                </span>
                                {yearPrefix && (
                                  <span
                                    className={`text-[10px] px-1.5 py-0.5 rounded font-bold font-numeric ${
                                      yearPrefix === '1405'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-blue-50 text-blue-700'
                                    }`}
                                  >
                                    {b.startDateShamsi}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold text-slate-400 font-numeric shrink-0">
                            {b.logCount} لاگ
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* فوتر دراپ‌دان */}
                <div className="px-3 py-2 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 font-medium">
                    می‌توانید چند بچ را همزمان تیک بزنید (حداکثر ۶ بچ)
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsBatchDropdownOpen(false)}
                    className="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
                  >
                    بستن
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ۳. فیلتر بازه تاریخ شمسی */}
          <div className="md:col-span-2">
            <PersianDatePicker
              label="از تاریخ شمسی"
              value={fromDateShamsi}
              onChange={setFromDateShamsi}
              placeholder="۱۴۰۵/۰۱/۰۱"
            />
          </div>

          <div className="md:col-span-2">
            <PersianDatePicker
              label="تا تاریخ شمسی"
              value={toDateShamsi}
              onChange={setToDateShamsi}
              placeholder="۱۴۰۵/۱۲/۲۹"
            />
          </div>

          {/* دکمه ریست تاریخ */}
          <div className="md:col-span-1">
            <button
              type="button"
              onClick={() => {
                setFromDateShamsi('');
                setToDateShamsi('');
              }}
              title="پاک‌سازی بازه تاریخ"
              className="w-full py-2 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 text-xs font-bold bg-slate-50 hover:bg-slate-100 transition-colors flex items-center justify-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ریست</span>
            </button>
          </div>
        </div>
      </div>

      {/* ردیف کارت‌های شاخص‌های کلیدی */}
      {metricStats.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {metricStats.map((stat) => {
            const Icon = stat.IconComponent;
            const isCumulative = stat.key === 'productAmount' || stat.key === 'agAmount';
            const displayValue = isCumulative
              ? stat.max
              : stat.last !== '0.00'
              ? stat.last
              : stat.operating !== '0.00'
              ? stat.operating
              : stat.max;

            const valueBadgeText = isCumulative ? 'مجموع کل' : stat.last !== '0.00' ? 'جاری' : 'پیک عملیاتی';

            return (
              <div
                key={stat.seriesKey}
                className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs hover:shadow-md hover:border-slate-300 transition-all duration-200 flex flex-col justify-between group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-bold text-slate-500 truncate" title={stat.label}>
                        {stat.label}
                      </span>
                      {isMultiBatchMode && (
                        <span
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-black shrink-0"
                          style={{
                            backgroundColor: `${BATCH_ACCENT_COLORS[stat.batchIndex % BATCH_ACCENT_COLORS.length]}18`,
                            color: BATCH_ACCENT_COLORS[stat.batchIndex % BATCH_ACCENT_COLORS.length],
                          }}
                        >
                          بچ {stat.batchNumber}
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-1.5 mt-1.5">
                      <span className="text-2xl lg:text-3xl font-black text-slate-900 font-numeric tracking-tight">
                        {Number(displayValue).toLocaleString('fa-IR')}
                      </span>
                      <span className="text-xs font-bold text-slate-400 font-numeric">{stat.unit}</span>
                    </div>
                  </div>

                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform"
                    style={{
                      backgroundColor: `${stat.color}15`,
                      color: stat.color,
                      border: `1.5px solid ${stat.color}30`,
                    }}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                </div>

                <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-semibold">
                  <div className="flex items-center gap-1 font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                    <span>▲</span>
                    <span>{valueBadgeText}</span>
                  </div>
                  <div className="text-slate-500 font-medium">
                    میانگین:{' '}
                    <strong className="text-slate-800 font-numeric">
                      {Number(stat.avg).toLocaleString('fa-IR')}
                    </strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* بخش اصلی نمودار و پنل جمع‌شونده انتخابگر شاخص‌ها */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 transition-all duration-300">
        {/* بلوک نمودار داینامیک: در حالت جمع‌شدن پنل، تمام ۱۲ ستون را می‌گیرد! */}
        <div
          className={`${
            isPanelCollapsed ? 'xl:col-span-12' : 'xl:col-span-9'
          } flex flex-col gap-3 transition-all duration-300`}
        >
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs flex flex-col">
            {/* نوار تنظیمات بالای نمودار */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-2 border-b border-slate-100 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-slate-800 font-bold">
                  <SlidersHorizontal className="w-4 h-4 text-amber-500" />
                  <span>تنظیمات نمودار:</span>
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => setChartType('line')}
                    className={`px-3 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                      chartType === 'line'
                        ? 'bg-white text-amber-600 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    خطی (Line)
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartType('area')}
                    className={`px-3 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                      chartType === 'area'
                        ? 'bg-white text-amber-600 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    مساحتی (Area)
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartType('bar')}
                    className={`px-3 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                      chartType === 'bar'
                        ? 'bg-white text-amber-600 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    میله‌ای (Bar)
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-bold text-xs">محور افقی (X):</span>
                  <select
                    value={xAxisMode}
                    onChange={(e) => setXAxisMode(e.target.value as any)}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 font-bold text-slate-800 text-xs focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    <option value="step">گام فرآیند (هم‌پوشانی دقیق بچ‌ها)</option>
                    <option value="dateTime">تاریخ و ساعت کامل</option>
                    <option value="time">فقط ساعت شیفت</option>
                  </select>
                </div>

                <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700 font-bold text-xs">
                  <input
                    type="checkbox"
                    checked={multiAxis}
                    onChange={(e) => setMultiAxis(e.target.checked)}
                    className="rounded border-slate-300 text-amber-500 focus:ring-0 accent-amber-500 w-4 h-4 cursor-pointer"
                  />
                  <span>چندمحوره</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700 font-bold text-xs">
                  <input
                    type="checkbox"
                    checked={smoothCurves}
                    onChange={(e) => setSmoothCurves(e.target.checked)}
                    className="rounded border-slate-300 text-amber-500 focus:ring-0 accent-amber-500 w-4 h-4 cursor-pointer"
                  />
                  <span>منحنی نرم</span>
                </label>

                {/* دکمه جمع‌کردن / بازکردن پنل سمت چپ */}
                <button
                  type="button"
                  onClick={() => setIsPanelCollapsed((prev) => !prev)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    isPanelCollapsed
                      ? 'bg-amber-500 text-white border-amber-500 hover:bg-amber-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                  title={isPanelCollapsed ? 'باز کردن پنل انتخاب شاخص‌ها' : 'جمع کردن پنل شاخص‌ها برای بزرگ‌تر شدن نمودار'}
                >
                  {isPanelCollapsed ? (
                    <>
                      <PanelLeftOpen className="w-4 h-4" />
                      <span>انتخاب شاخص‌ها ({activeSeriesList.length})</span>
                    </>
                  ) : (
                    <>
                      <PanelLeftClose className="w-4 h-4" />
                      <span>جمع کردن پنل</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* نوار تفکیک و شخصی‌سازی رنگ سری‌های فعال (به‌ویژه در مقایسه چندبچ) */}
            {activeSeriesList.length > 0 && (
              <div className="flex items-center justify-between gap-2 pb-2.5 mb-2 border-b border-slate-100/80 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 ml-1">
                    <Palette className="w-3.5 h-3.5 text-amber-500" />
                    <span>تغییر رنگ هر خط:</span>
                  </span>
                  {activeSeriesList.map((s) => (
                    <button
                      key={s.seriesKey}
                      type="button"
                      onClick={(e) => handleOpenColorPicker(e, s.seriesKey, s.label, s.defaultColor)}
                      title="کلیک برای تغییر رنگ این سری و ذخیره در سیستم"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200/90 text-[11px] font-bold text-slate-700 transition-all cursor-pointer hover:shadow-2xs"
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 ring-2 ring-white shadow-xs"
                        style={{ backgroundColor: s.color }}
                      />
                      <span>{s.label}</span>
                    </button>
                  ))}
                </div>
                {hasCustomColors && (
                  <button
                    type="button"
                    onClick={handleResetAllColors}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-amber-600 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>ریست رنگ‌ها</span>
                  </button>
                )}
              </div>
            )}

            {/* بوم رندر ECharts */}
            <div className={`w-full ${isPanelCollapsed ? 'h-[580px]' : 'h-[520px]'} relative transition-all duration-300`}>
              {isDataLoading ? (
                <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-xs z-10">
                  <LoadingState message="در حال استخراج و تحلیل داده‌های استورد پروسیجر..." />
                </div>
              ) : isError ? (
                <div className="absolute inset-0 flex items-center justify-center">
                  <ErrorState
                    title="خطا در اتصال به پروسیجر"
                    message="امکان دریافت داده‌های نمودار وجود ندارد."
                    onRetry={() => refetchData()}
                  />
                </div>
              ) : allChartPoints.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                  <Info className="w-8 h-8 text-slate-300" />
                  <p className="text-sm font-bold text-slate-600">
                    هیچ رکوردی برای راکتور و بچ‌های انتخاب‌شده یافت نشد.
                  </p>
                  <p className="text-xs text-slate-400">
                    لطفاً بچ دیگری را انتخاب کرده یا فیلتر تاریخ را پاک کنید.
                  </p>
                </div>
              ) : activeSeriesList.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                  <Sparkles className="w-8 h-8 text-amber-300" />
                  <p className="text-sm font-bold text-slate-600">
                    هیچ شاخصی برای نمایش روی نمودار انتخاب نشده است.
                  </p>
                  <p className="text-xs text-slate-400">
                    از پنل انتخاب شاخص‌ها، حداقل یک فیلد از یکی از بچ‌ها را فعال کنید.
                  </p>
                </div>
              ) : (
                <ReactECharts
                  ref={echartsRef}
                  option={chartOption}
                  style={{ height: '100%', width: '100%' }}
                  opts={{ renderer: 'canvas' }}
                  notMerge={true}
                  lazyUpdate={true}
                />
              )}
            </div>

            {/* نوار فوتر زیر نمودار */}
            <div className="flex items-center justify-between pt-3 mt-1 border-t border-slate-100 text-[11px] text-slate-500 flex-wrap gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">
                  تعداد کل نقاط: <strong className="text-slate-900 font-numeric">{allChartPoints.length}</strong> لاگ
                </span>
                <span>•</span>
                <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-bold border border-amber-200/60">
                  سری‌های رسم‌شده: <strong className="text-amber-600 font-numeric">{activeSeriesList.length}</strong> خط
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowTable((prev) => !prev)}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-slate-700 hover:text-amber-700 hover:bg-amber-50 border border-slate-200/80 font-bold transition-all cursor-pointer"
              >
                <Table className="w-3.5 h-3.5 text-amber-600" />
                <span>{showTable ? 'بستن جدول خام داده‌ها' : 'مشاهده جدول خام داده‌ها'}</span>
              </button>
            </div>
          </div>

          {/* جدول جمع‌شونده داده‌های خام لاگ */}
          {showTable && allChartPoints.length > 0 && (
            <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-xs">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  <h3 className="text-xs font-black text-slate-800">
                    جدول ثبت لاگ‌های{' '}
                    {selectedBatchInfos.map((b) => `بچ ${b.batchNumber}`).join('، ')}
                  </h3>
                </div>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 font-bold">
                  پایگاه داده HalalSazan
                </span>
              </div>
              <div className="max-h-80 overflow-y-auto overflow-x-auto text-xs rounded-xl border border-slate-200/80">
                <table className="w-full text-right border-collapse">
                  <thead className="sticky top-0 bg-slate-100/95 backdrop-blur-xs z-10 border-b border-slate-200">
                    <tr className="text-slate-700 font-black text-[11px]">
                      <th className="p-2.5">#</th>
                      <th className="p-2.5">بچ</th>
                      <th className="p-2.5">ساعت</th>
                      <th className="p-2.5">تاریخ شمسی</th>
                      <th className="p-2.5">سرعت AZG</th>
                      <th className="p-2.5">حجم AZG</th>
                      <th className="p-2.5">سرعت AG</th>
                      <th className="p-2.5">حجم AG</th>
                      <th className="p-2.5">دمای ستون (°C)</th>
                      <th className="p-2.5">فشار راکتور (bar)</th>
                      <th className="p-2.5">عدد اسیدی</th>
                      <th className="p-2.5">درجه خلوص</th>
                      <th className="p-2.5">اپراتور</th>
                      <th className="p-2.5">توضیحات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allChartPoints.map((p, i) => (
                      <tr
                        key={`${p.batchId}-${p.id}-${i}`}
                        className="border-b border-slate-100 odd:bg-white even:bg-slate-50/50 hover:bg-amber-50/40 transition-colors text-slate-700 font-semibold"
                      >
                        <td className="p-2.5 text-slate-400 font-numeric">{i + 1}</td>
                        <td className="p-2.5">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-black font-numeric">
                            بچ {p.batchNumber}
                          </span>
                        </td>
                        <td className="p-2.5 font-bold text-slate-900 font-numeric">{p.inspectionTime}</td>
                        <td className="p-2.5 font-numeric text-slate-600">{p.logDateShamsi}</td>
                        <td className="p-2.5">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 font-black font-numeric">
                            {p.productSpeed}
                          </span>
                        </td>
                        <td className="p-2.5 font-numeric text-amber-900 font-bold">{p.productAmount}</td>
                        <td className="p-2.5">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-cyan-50 text-cyan-700 font-black font-numeric">
                            {p.agSpeed}
                          </span>
                        </td>
                        <td className="p-2.5 font-numeric text-cyan-900 font-bold">{p.agAmount}</td>
                        <td className="p-2.5">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-pink-50 text-pink-700 font-black font-numeric">
                            {p.distillationTopTemp}
                          </span>
                        </td>
                        <td className="p-2.5">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-black font-numeric">
                            {p.reactorPressure}
                          </span>
                        </td>
                        <td className="p-2.5">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-black font-numeric">
                            {p.acidNumber}
                          </span>
                        </td>
                        <td className="p-2.5 font-numeric text-slate-700 font-bold">{p.productDegree}%</td>
                        <td className="p-2.5 text-slate-800 font-bold">{p.operatorName || '-'}</td>
                        <td className="p-2.5 text-slate-500 text-[11px] max-w-xs truncate" title={p.description}>
                          {p.description || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* ستون سمت چپ: پنل جمع‌شونده انتخابگر شاخص‌ها به تفکیک هر بچ + پالت رنگ */}
        {!isPanelCollapsed && (
          <div className="xl:col-span-3 flex flex-col gap-3">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs flex flex-col max-h-[760px]">
              {/* هدر پنل انتخابگر */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-600 shrink-0">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-black text-slate-800 truncate">
                    {isMultiBatchMode ? 'شاخص‌ها به تفکیک هر بچ' : 'انتخاب شاخص‌های نمودار'}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500 text-white font-black shadow-2xs font-numeric">
                    {activeSeriesList.length} خط
                  </span>
                  {isMultiBatchMode && (
                    <button
                      type="button"
                      onClick={toggleAllBatchAccordions}
                      title={
                        selectedBatchInfos.every((b) => expandedBatchIds.has(b.batchId))
                          ? 'جمع کردن همه بچ‌ها'
                          : 'باز کردن همه بچ‌ها'
                      }
                      className="p-1 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                    >
                      <ChevronsUpDown className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsPanelCollapsed(true)}
                    title="جمع کردن پنل برای بزرگ‌تر شدن نمودار"
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <PanelLeftClose className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 py-2.5 leading-relaxed font-medium shrink-0">
                {isMultiBatchMode ? (
                  <>
                    برای هر بچ، فیلدهای دلخواه خود را جداگانه انتخاب کنید. روی <strong className="text-slate-700">دایره رنگی</strong> کنار هر فیلد کلیک کنید تا رنگ همان خط را تغییر دهید:
                  </>
                ) : (
                  <>
                    روی هر شاخص کلیک کنید تا به نمودار اضافه شود. روی <strong className="text-slate-700">دایره رنگی</strong> کنار هر شاخص کلیک کنید تا رنگ آن را تغییر دهید:
                  </>
                )}
              </p>

              {/* لیست بچ‌ها (در حالت چندبچ: کارت آکاردئونی مجزا برای هر بچ | در حالت تک‌بچ: نمایش مستقیم با دسته‌بندی جمع‌شونده) */}
              <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
                {selectedBatchInfos.map((batch, bIdx) => {
                  const batchAccent = BATCH_ACCENT_COLORS[bIdx % BATCH_ACCENT_COLORS.length];
                  const batchKeys = getBatchActiveKeys(batch.batchId);
                  const isBatchExpanded = !isMultiBatchMode || expandedBatchIds.has(batch.batchId);
                  const activeBatchMetrics = AVAILABLE_METRICS.filter((m) => batchKeys.has(m.key));

                  return (
                    <div
                      key={batch.batchId}
                      className={`rounded-2xl border transition-all overflow-hidden ${
                        isMultiBatchMode
                          ? 'border-slate-200/90 bg-white shadow-2xs border-r-4'
                          : 'border-transparent bg-transparent'
                      }`}
                      style={isMultiBatchMode ? { borderRightColor: batchAccent } : {}}
                    >
                      {/* هدر آکاردئون هر بچ (در حالت چندبچ با قابلیت جمع‌شوندگی؛ در حالت تک‌بچ به صورت نوار خلاصه) */}
                      {isMultiBatchMode ? (
                        <div className="bg-slate-50/90 border-b border-slate-100">
                          <button
                            type="button"
                            onClick={() => toggleBatchAccordion(batch.batchId)}
                            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-right hover:bg-slate-100/70 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-3 h-3 rounded-full shrink-0 ring-2 ring-white shadow-xs"
                                style={{ backgroundColor: batchAccent }}
                              />
                              <div className="flex flex-col min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-black text-slate-900">بچ {batch.batchNumber}</span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200/80 text-slate-600 font-bold">
                                    راکتور {batch.reactorId === 1 ? '۳' : '۴'}
                                  </span>
                                </div>
                                {batch.startDateShamsi && (
                                  <span className="text-[10px] text-slate-400 font-numeric mt-0.5">
                                    {batch.startDateShamsi}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className="text-[10px] px-2 py-0.5 rounded-full font-black font-numeric"
                                style={{
                                  backgroundColor: batchKeys.size > 0 ? `${batchAccent}18` : '#f1f5f9',
                                  color: batchKeys.size > 0 ? batchAccent : '#94a3b8',
                                }}
                              >
                                {batchKeys.size} شاخص
                              </span>
                              <ChevronDown
                                className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                                  isBatchExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            </div>
                          </button>

                          {/* پیش‌نمایش فشرده فیلدهای انتخاب‌شده هنگام جمع‌بودن آکاردئون بچ */}
                          {!isBatchExpanded && activeBatchMetrics.length > 0 && (
                            <div className="px-2.5 pb-2.5 pt-0.5 flex flex-wrap gap-1">
                              {activeBatchMetrics.map((m) => {
                                const seriesDesc = activeSeriesByBatchAndMetric.get(`${batch.batchId}__${m.key}`);
                                const chipColor = seriesDesc?.color || m.color;
                                return (
                                  <span
                                    key={m.key}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200/90 text-[10px] font-bold text-slate-700"
                                  >
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: chipColor }}
                                    />
                                    <span className="truncate max-w-[115px]">{m.label}</span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleMetricForBatch(batch.batchId, m.key);
                                      }}
                                      title="حذف این شاخص از بچ"
                                      className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                                    >
                                      <X className="w-2.5 h-2.5" />
                                    </button>
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between px-2.5 py-1.5 mb-2 rounded-xl bg-slate-50 border border-slate-200/70">
                          <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-700">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: batchAccent }}
                            />
                            <span>
                              بچ {batch.batchNumber} • راکتور {batch.reactorId === 1 ? '۳' : '۴'}
                            </span>
                          </div>
                          {batchKeys.size > 0 && (
                            <button
                              type="button"
                              onClick={() => clearBatchMetrics(batch.batchId)}
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                              title="پاک کردن تمام شاخص‌های انتخابی"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>پاک کردن</span>
                            </button>
                          )}
                        </div>
                      )}

                      {/* بدنه آکاردئون بچ: نوار ابزار سریع + دسته‌بندی‌های جمع‌شونده */}
                      {isBatchExpanded && (
                        <div className={isMultiBatchMode ? 'p-2.5 space-y-2.5 bg-white' : 'space-y-2.5'}>
                          {/* دکمه‌های عملیات سریع روی این بچ در حالت چندبچ */}
                          {isMultiBatchMode && (
                            <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-slate-100">
                              <button
                                type="button"
                                onClick={() => applyBatchMetricsToAll(batch.batchId, batch.batchNumber)}
                                disabled={batchKeys.size === 0}
                                title="اعمال همین ترکیب فیلدها روی تمام بچ‌های انتخاب‌شده"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 hover:bg-amber-50 text-slate-600 hover:text-amber-700 border border-slate-200/80 text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <Copy className="w-3 h-3" />
                                <span>کپی به همه بچ‌ها</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => clearBatchMetrics(batch.batchId)}
                                disabled={batchKeys.size === 0}
                                title="پاک کردن تمام فیلدهای این بچ برای انتخاب مجدد"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200/80 text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>پاک کردن این بچ</span>
                              </button>
                            </div>
                          )}

                          {/* دسته‌بندی‌های جمع‌شونده فیلدها برای همین بچ */}
                          {categories.map((cat) => {
                            const catMetrics = AVAILABLE_METRICS.filter((m) => m.category === cat.id);
                            const activeInCat = catMetrics.filter((m) => batchKeys.has(m.key)).length;
                            const isCatCollapsed = collapsedCategories.has(`${batch.batchId}__${cat.id}`);
                            const Icon = cat.icon;

                            return (
                              <div
                                key={`${batch.batchId}-${cat.id}`}
                                className="border border-slate-200/70 rounded-xl bg-slate-50/60 overflow-hidden"
                              >
                                <div
                                  onClick={() => toggleCategoryCollapse(batch.batchId, cat.id)}
                                  className="flex items-center justify-between px-2.5 py-2 cursor-pointer select-none hover:bg-slate-100/70 transition-colors"
                                >
                                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800 min-w-0">
                                    <ChevronDown
                                      className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
                                        isCatCollapsed ? 'rotate-90' : ''
                                      }`}
                                    />
                                    <Icon className={`w-3.5 h-3.5 shrink-0 ${cat.color}`} />
                                    <span className="truncate">{cat.title}</span>
                                    {activeInCat > 0 && (
                                      <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-700 font-black font-numeric shrink-0">
                                        {activeInCat}/{catMetrics.length}
                                      </span>
                                    )}
                                  </div>
                                  <div
                                    className="flex items-center gap-1 text-[10px] font-bold shrink-0"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => selectCategoryAllForBatch(batch.batchId, cat.id)}
                                      className="text-amber-600 hover:text-amber-700 hover:underline cursor-pointer"
                                    >
                                      همه
                                    </button>
                                    <span className="text-slate-300">|</span>
                                    <button
                                      type="button"
                                      onClick={() => unselectCategoryAllForBatch(batch.batchId, cat.id)}
                                      className="text-slate-400 hover:text-slate-600 cursor-pointer"
                                    >
                                      هیچ‌کدام
                                    </button>
                                  </div>
                                </div>

                                {!isCatCollapsed && (
                                  <div className="px-2 pb-2 pt-1 space-y-1 border-t border-slate-200/50">
                                    {catMetrics.map((m) => {
                                      const isChecked = batchKeys.has(m.key);
                                      const seriesDesc = activeSeriesByBatchAndMetric.get(
                                        `${batch.batchId}__${m.key}`
                                      );
                                      const colorKey = isMultiBatchMode
                                        ? `${batch.batchId}__${m.key}`
                                        : String(m.key);
                                      const pickerLabel = isMultiBatchMode
                                        ? `${m.label} — بچ ${batch.batchNumber}`
                                        : m.label;
                                      const defaultColor = seriesDesc?.defaultColor || m.color;
                                      const displayColor =
                                        seriesDesc?.color ||
                                        customColors[colorKey] ||
                                        getMetricDisplayColor(m);

                                      return (
                                        <div
                                          key={`${batch.batchId}-${m.key}`}
                                          onClick={() => toggleMetricForBatch(batch.batchId, m.key)}
                                          className={`flex items-center justify-between px-2 py-1.5 rounded-lg text-xs font-bold cursor-pointer select-none transition-all ${
                                            isChecked
                                              ? 'bg-white text-slate-900 border-r-4 shadow-2xs ring-1 ring-slate-200/80'
                                              : 'text-slate-500 hover:bg-white/80 hover:text-slate-800'
                                          }`}
                                          style={isChecked ? { borderRightColor: displayColor } : {}}
                                        >
                                          <div className="flex items-center gap-2 min-w-0">
                                            {/* دکمه دایره رنگی جهت باز کردن Color Picker اختصاصی همین بچ + شاخص */}
                                            <button
                                              type="button"
                                              onClick={(e) =>
                                                handleOpenColorPicker(e, colorKey, pickerLabel, defaultColor)
                                              }
                                              title="تغییر رنگ این خط"
                                              className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs ring-2 ring-white hover:scale-125 transition-transform cursor-pointer border border-black/15"
                                              style={{ backgroundColor: displayColor }}
                                            />
                                            <span className="text-[11px] truncate">{m.label}</span>
                                          </div>
                                          <div className="flex items-center gap-1.5 shrink-0">
                                            <span className="text-[10px] text-slate-400 font-numeric">
                                              ({m.unit})
                                            </span>
                                            {isChecked && <Check className="w-3.5 h-3.5 text-amber-500" />}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* پاپ‌آپ شناور انتخابگر رنگ پیشرفته (مطابق طراحی مرجع تیره) */}
      {openColorPicker && (
        <div
          className="fixed z-50"
          style={{
            top: openColorPicker.top,
            left: openColorPicker.left,
          }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <ColorPickerPopover
            color={customColors[openColorPicker.colorKey] || openColorPicker.defaultColor}
            defaultColor={openColorPicker.defaultColor}
            label={openColorPicker.label}
            onChange={(hex) => handleColorChange(openColorPicker.colorKey, hex)}
            onReset={() => handleResetSingleColor(openColorPicker.colorKey)}
            onClose={() => setOpenColorPicker(null)}
          />
        </div>
      )}
    </div>
  );
};
