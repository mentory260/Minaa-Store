import { DualCurrency, RoleType, ROLE_META } from '../types';

export const DEFAULT_IQD_PER_USD = 1500; // 150,000 IQD per $100
export const EXCHANGE_RATE_PRESETS = [
  { per100: 132000, label: 'السعر الرسمي' },
  { per100: 148000, label: 'السوق' },
  { per100: 150000, label: 'متوسط السوق' },
  { per100: 152000, label: 'مرتفع' },
];

export function isDualCurrency(code: string): code is DualCurrency {
  return code === 'د.ع' || code === '$';
}

export function otherDualCurrency(curr: DualCurrency): DualCurrency {
  return curr === 'د.ع' ? '$' : 'د.ع';
}

export function sanitizeRate(iqdPerUsd: number): number {
  if (!Number.isFinite(iqdPerUsd) || iqdPerUsd <= 0) return DEFAULT_IQD_PER_USD;
  return Math.max(100, Math.min(20000, iqdPerUsd));
}

export function convertCurrency(
  amount: number,
  from: string,
  to: string,
  iqdPerUsd: number
): number {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (from === to) return safe;
  const rate = sanitizeRate(iqdPerUsd);
  if (from === 'د.ع' && to === '$') {
    return Math.round((safe / rate) * 100) / 100;
  }
  if (from === '$' && to === 'د.ع') {
    return Math.round(safe * rate);
  }
  return safe;
}

export function formatMoney(amount: number, currency = 'د.ع'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === 'د.ع') {
    return `${Math.round(safe).toLocaleString('en-US', {
      maximumFractionDigits: 0,
    })} د.ع`;
  }
  if (currency === '$') {
    const rounded = Math.round(safe * 100) / 100;
    const isInt = Math.abs(rounded % 1) < 0.005;
    return `$${rounded.toLocaleString('en-US', {
      minimumFractionDigits: isInt ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${safe.toLocaleString('en-US', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

export function formatConvertedHint(
  amount: number,
  fromCurrency: string,
  iqdPerUsd: number
): string {
  if (!isDualCurrency(fromCurrency)) return '';
  const target = otherDualCurrency(fromCurrency);
  const converted = convertCurrency(amount, fromCurrency, target, iqdPerUsd);
  return `≈ ${formatMoney(converted, target)}`;
}

export function formatRatePer100(iqdPerUsd: number): string {
  const per100 = Math.round(sanitizeRate(iqdPerUsd) * 100);
  return `${per100.toLocaleString('en-US')} د.ع لكل 100$`;
}

export function appendOriginNote(
  note: string,
  inputCurrency: string,
  baseCurrency: string,
  originalAmount: number,
  iqdPerUsd: number
): string {
  const trimmed = note.trim();
  if (inputCurrency === baseCurrency || !isDualCurrency(inputCurrency) || !isDualCurrency(baseCurrency)) {
    return trimmed;
  }
  const per100 = Math.round(sanitizeRate(iqdPerUsd) * 100).toLocaleString('en-US');
  const tag = `[الأصل: ${formatMoney(originalAmount, inputCurrency)} · سعر ${per100}]`;
  return trimmed ? `${trimmed} ${tag}` : tag;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function currentMonthISO(): string {
  return todayISO().slice(0, 7);
}

export function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysUntil(dateStr: string): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date(`${todayISO()}T00:00:00`);
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`;
}

export function makePlatformCode(role: RoleType): string {
  const prefix = ROLE_META[role].codePrefix;
  const num = Math.floor(1000 + Math.random() * 89999);
  return `${prefix}-${num}`;
}

export function exportCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };
  const csvBody = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\r\n');
  // UTF-8 BOM ensures Arabic text opens cleanly in Microsoft Excel
  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
