// Verbatim boundaries synchronized with firebase-blueprint.json
export const LIMITS = {
  id: 128,
  displayName: 80,
  email: 120,
  phone: 30,
  currency: 10,
  platformCode: 16,
  businessName: 100,
  city: 60,
  counterpartyName: 100,
  itemSummary: 200,
  title: 120,
  sku: 40,
  unit: 30,
  notes: 400,
  shortNote: 200,
  sharedNote: 300,
  dateStr: 20,
  periodMonth: 10,
  maxAmount: 1_000_000_000,
} as const;

export const PATTERNS = {
  id: /^[a-zA-Z0-9_-]+$/,
  platformCode: /^[A-Z]{2}-[0-9]{4,6}$/,
} as const;

export function clampStr(val: string, max: number): string {
  return (val || '').trim().slice(0, max);
}

export function clampAmount(val: number): number {
  if (!Number.isFinite(val) || val < 0) return 0;
  return Math.min(Math.round(val * 100) / 100, LIMITS.maxAmount);
}

export function computeStatus(total: number, paid: number): 'paid' | 'partial' | 'unpaid' {
  if (total <= 0) return 'paid';
  if (paid >= total - 0.009) return 'paid';
  if (paid > 0) return 'partial';
  return 'unpaid';
}
