import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Pipette, RotateCcw, Check } from 'lucide-react';

interface ColorPickerPopoverProps {
  color: string;
  defaultColor?: string;
  label?: string;
  onChange: (hexColor: string) => void;
  onReset?: () => void;
  onClose?: () => void;
}

const PRESET_SWATCHES = [
  '#f87171', '#1e1b2e', '#5b5f82', '#4c5270', '#5b6ef5', '#4f7be8', '#5294ff', '#4da3ff',
  '#0f2438', '#365a7d', '#0d9488', '#f5c249', '#10b981', '#84cc16', '#f97316', '#ec4899',
  '#a855f7', '#06b6d4', '#ef4444', '#eab308', '#6366f1', '#14b8a6', '#e11d48', '#475569',
];

function clamp(val: number, min: number, max: number) {
  return Math.min(max, Math.max(min, val));
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);

  const r = parseInt(full.slice(0, 2), 16) / 255 || 0;
  const g = parseInt(full.slice(2, 4), 16) / 255 || 0;
  const b = parseInt(full.slice(4, 6), 16) / 255 || 0;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : d / max;
  const v = max;

  return { h, s, v };
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;

  let r = 0,
    g = 0,
    b = 0;

  if (h >= 0 && h < 60) {
    r = c; g = x; b = 0;
  } else if (h >= 60 && h < 120) {
    r = x; g = c; b = 0;
  } else if (h >= 120 && h < 180) {
    r = 0; g = c; b = x;
  } else if (h >= 180 && h < 240) {
    r = 0; g = x; b = c;
  } else if (h >= 240 && h < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }

  const toHex = (n: number) =>
    clamp(Math.round((n + m) * 255), 0, 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function isValidHex(hex: string): boolean {
  return /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(hex.trim());
}

export const ColorPickerPopover: React.FC<ColorPickerPopoverProps> = ({
  color,
  defaultColor,
  label,
  onChange,
  onReset,
  onClose,
}) => {
  const initial = isValidHex(color) ? color : '#3b82f6';
  const [hsv, setHsv] = useState(() => hexToHsv(initial));
  const [hexInput, setHexInput] = useState(initial.toLowerCase());
  const [alpha, setAlpha] = useState(100);

  const svBoxRef = useRef<HTMLDivElement>(null);
  const hueBarRef = useRef<HTMLDivElement>(null);
  const alphaBarRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<'sv' | 'hue' | 'alpha' | null>(null);

  useEffect(() => {
    if (isValidHex(color) && color.toLowerCase() !== hexInput.toLowerCase()) {
      setHsv(hexToHsv(color));
      setHexInput(color.toLowerCase());
    }
  }, [color]);

  const emitColor = useCallback(
    (nextH: number, nextS: number, nextV: number) => {
      const hex = hsvToHex(nextH, nextS, nextV);
      setHsv({ h: nextH, s: nextS, v: nextV });
      setHexInput(hex);
      onChange(hex);
    },
    [onChange]
  );

  const handleSvMove = useCallback(
    (clientX: number, clientY: number) => {
      const rect = svBoxRef.current?.getBoundingClientRect();
      if (!rect) return;
      const s = clamp((clientX - rect.left) / rect.width, 0, 1);
      const v = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
      emitColor(hsv.h, s, v);
    },
    [hsv.h, emitColor]
  );

  const handleHueMove = useCallback(
    (clientX: number) => {
      const rect = hueBarRef.current?.getBoundingClientRect();
      if (!rect) return;
      const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
      const nextH = Math.round(ratio * 359);
      emitColor(nextH, hsv.s, hsv.v);
    },
    [hsv.s, hsv.v, emitColor]
  );

  const handleAlphaMove = useCallback((clientX: number) => {
    const rect = alphaBarRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    setAlpha(Math.round(ratio * 100));
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingRef.current) return;
      e.preventDefault();
      if (draggingRef.current === 'sv') handleSvMove(e.clientX, e.clientY);
      else if (draggingRef.current === 'hue') handleHueMove(e.clientX);
      else if (draggingRef.current === 'alpha') handleAlphaMove(e.clientX);
    };
    const onUp = () => {
      draggingRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [handleSvMove, handleHueMove, handleAlphaMove]);

  const handleHexChange = (val: string) => {
    const normalized = val.startsWith('#') ? val : `#${val}`;
    setHexInput(normalized);
    if (isValidHex(normalized)) {
      const full =
        normalized.length === 4
          ? `#${normalized[1]}${normalized[1]}${normalized[2]}${normalized[2]}${normalized[3]}${normalized[3]}`
          : normalized.toLowerCase();
      setHsv(hexToHsv(full));
      onChange(full);
    }
  };

  const handleEyeDropper = async () => {
    if ('EyeDropper' in window) {
      try {
        const dropper = new (window as any).EyeDropper();
        const res = await dropper.open();
        if (res?.sRGBHex) {
          handleHexChange(res.sRGBHex);
        }
      } catch {
        // user cancelled eyedropper
      }
    }
  };

  const pureHueHex = hsvToHex(hsv.h, 1, 1);
  const currentHex = hsvToHex(hsv.h, hsv.s, hsv.v);

  return (
    <div
      dir="ltr"
      onClick={(e) => e.stopPropagation()}
      className="w-[264px] bg-[#242424] text-slate-100 rounded-xl shadow-2xl border border-white/10 overflow-hidden select-none z-50"
      style={{ boxShadow: '0 20px 50px rgba(0,0,0,0.55)' }}
    >
      {/* عنوان اختیاری بالای پیکر */}
      {label && (
        <div
          dir="rtl"
          className="px-3 py-2 bg-[#1c1c1c] border-b border-white/10 flex items-center justify-between gap-2"
        >
          <span className="text-[11px] font-bold text-slate-200 truncate">{label}</span>
          {defaultColor && onReset && (
            <button
              type="button"
              onClick={() => {
                onReset();
                setHsv(hexToHsv(defaultColor));
                setHexInput(defaultColor.toLowerCase());
              }}
              title="بازگردانی رنگ پیش‌فرض"
              className="flex items-center gap-1 text-[10px] text-amber-400 hover:text-amber-300 font-bold cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>پیش‌فرض</span>
            </button>
          )}
        </div>
      )}

      {/* بوم گرادینت دو بعدی اشباع و روشنایی (Saturation / Brightness) */}
      <div
        ref={svBoxRef}
        onMouseDown={(e) => {
          draggingRef.current = 'sv';
          handleSvMove(e.clientX, e.clientY);
        }}
        className="relative w-full h-[142px] cursor-crosshair"
        style={{
          backgroundColor: pureHueHex,
          backgroundImage:
            'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)',
        }}
      >
        <div
          className="absolute w-4 h-4 rounded-full border-2 border-white shadow-md pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${hsv.s * 100}%`,
            top: `${(1 - hsv.v) * 100}%`,
            backgroundColor: currentHex,
            boxShadow: '0 0 0 1.5px rgba(0,0,0,0.6), 0 2px 6px rgba(0,0,0,0.5)',
          }}
        />
      </div>

      {/* کنترل‌های میانی: قطره‌چکان، پیش‌نمایش، نوار رنگ (Hue) و شفافیت */}
      <div className="p-3 space-y-3">
        <div className="flex items-center gap-2.5">
          {/* دکمه قطره‌چکان */}
          <button
            type="button"
            onClick={handleEyeDropper}
            title="انتخاب رنگ از صفحه (Eyedropper)"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <Pipette className="w-4 h-4" />
          </button>

          {/* دایره پیش‌نمایش رنگ انتخاب‌شده */}
          <div
            className="w-8 h-8 rounded-full border-2 border-white/25 shrink-0 shadow-inner"
            style={{ backgroundColor: currentHex, opacity: alpha / 100 }}
          />

          {/* اسلایدرهای Hue و Alpha */}
          <div className="flex-1 space-y-2.5">
            {/* نوار رنگین‌کمانی Hue */}
            <div
              ref={hueBarRef}
              onMouseDown={(e) => {
                draggingRef.current = 'hue';
                handleHueMove(e.clientX);
              }}
              className="relative h-3 rounded-full cursor-pointer"
              style={{
                background:
                  'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
              }}
            >
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#2e2e2e] border-2 border-slate-200 shadow-md pointer-events-none"
                style={{ left: `${(hsv.h / 359) * 100}%` }}
              />
            </div>

            {/* نوار شفافیت شطرنجی (Alpha) */}
            <div
              ref={alphaBarRef}
              onMouseDown={(e) => {
                draggingRef.current = 'alpha';
                handleAlphaMove(e.clientX);
              }}
              className="relative h-3 rounded-full cursor-pointer overflow-visible"
              style={{
                backgroundImage: `linear-gradient(to right, transparent, ${currentHex}), repeating-conic-gradient(#666 0% 25%, #ccc 0% 50%)`,
                backgroundSize: '100% 100%, 8px 8px',
              }}
            >
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#2e2e2e] border-2 border-slate-200 shadow-md pointer-events-none"
                style={{ left: `${alpha}%` }}
              />
            </div>
          </div>
        </div>

        {/* ورودی کد HEX */}
        <div className="flex flex-col items-center gap-1">
          <input
            type="text"
            value={hexInput}
            onChange={(e) => handleHexChange(e.target.value)}
            maxLength={7}
            className="w-full bg-[#1a1a1a] border border-white/15 focus:border-amber-400 rounded-md px-2.5 py-1.5 text-center font-mono text-xs font-bold text-slate-100 focus:outline-none tracking-wider"
          />
          <span className="text-[10px] font-bold tracking-widest text-slate-400">HEX</span>
        </div>

        {/* جداکننده */}
        <div className="border-t border-white/10 pt-2.5">
          {/* شبکه پالت رنگ‌های آماده (مطابق تصویر مرجع) */}
          <div className="grid grid-cols-8 gap-1.5">
            {PRESET_SWATCHES.map((swatch) => {
              const isSelected = currentHex.toLowerCase() === swatch.toLowerCase();
              return (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => handleHexChange(swatch)}
                  className={`w-6 h-6 rounded-[4px] border transition-transform hover:scale-110 cursor-pointer flex items-center justify-center ${
                    isSelected ? 'border-white ring-2 ring-amber-400 scale-105' : 'border-white/15'
                  }`}
                  style={{ backgroundColor: swatch }}
                  title={swatch}
                >
                  {isSelected && <Check className="w-3 h-3 text-white drop-shadow" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* دکمه تایید و بستن */}
        {onClose && (
          <div dir="rtl" className="pt-1 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black transition-colors cursor-pointer"
            >
              تایید و ذخیره
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
