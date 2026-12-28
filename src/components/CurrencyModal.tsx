import React, { useEffect, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { Modal } from './Modal';
import {
  EXCHANGE_RATE_PRESETS,
  convertCurrency,
  formatMoney,
  sanitizeRate,
} from '../lib/format';
import { DualCurrency } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  displayCurrency: DualCurrency;
  iqdPerUsd: number;
  onChangeDisplayCurrency: (curr: DualCurrency) => void;
  onChangeRate: (nextIqdPerUsd: number) => void;
}

export const CurrencyModal: React.FC<Props> = ({
  open,
  onClose,
  displayCurrency,
  iqdPerUsd,
  onChangeDisplayCurrency,
  onChangeRate,
}) => {
  const [ratePer100Input, setRatePer100Input] = useState(String(Math.round(iqdPerUsd * 100)));
  const [usdInput, setUsdInput] = useState('100');
  const [iqdInput, setIqdInput] = useState(String(Math.round(iqdPerUsd * 100)));
  const [lastEdited, setLastEdited] = useState<'usd' | 'iqd'>('usd');

  useEffect(() => {
    if (open) {
      const per100 = Math.round(sanitizeRate(iqdPerUsd) * 100);
      setRatePer100Input(String(per100));
      if (lastEdited === 'usd') {
        const usdNum = Number(usdInput) || 0;
        setIqdInput(String(Math.round(convertCurrency(usdNum, '$', 'د.ع', iqdPerUsd))));
      } else {
        const iqdNum = Number(iqdInput) || 0;
        setUsdInput(String(convertCurrency(iqdNum, 'د.ع', '$', iqdPerUsd)));
      }
    }
  }, [open, iqdPerUsd]);

  const applyRatePer100 = (per100: number) => {
    if (!Number.isFinite(per100) || per100 < 10000 || per100 > 2000000) return;
    const per1 = per100 / 100;
    onChangeRate(per1);
    setRatePer100Input(String(Math.round(per100)));
    if (lastEdited === 'usd') {
      const usdNum = Number(usdInput) || 0;
      setIqdInput(String(Math.round(usdNum * per1)));
    } else {
      const iqdNum = Number(iqdInput) || 0;
      setUsdInput(String(Math.round((iqdNum / per1) * 100) / 100));
    }
  };

  const handleUsdChange = (val: string) => {
    setLastEdited('usd');
    setUsdInput(val);
    const num = Number(val);
    if (!val || !Number.isFinite(num)) {
      setIqdInput('');
      return;
    }
    setIqdInput(String(Math.round(convertCurrency(num, '$', 'د.ع', iqdPerUsd))));
  };

  const handleIqdChange = (val: string) => {
    setLastEdited('iqd');
    setIqdInput(val);
    const num = Number(val);
    if (!val || !Number.isFinite(num)) {
      setUsdInput('');
      return;
    }
    setUsdInput(String(convertCurrency(num, 'د.ع', '$', iqdPerUsd)));
  };

  const currentPer100 = Math.round(sanitizeRate(iqdPerUsd) * 100);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="العملة وسعر الصرف (IQD / USD)"
      subtitle={`السعر الحالي: ${currentPer100.toLocaleString('en-US')} د.ع لكل 100$`}
      maxWidth="md"
    >
      <div className="space-y-5">
        {/* Display Currency Switcher */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            عملة عرض المبالغ والتقارير الآن
          </div>
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => onChangeDisplayCurrency('د.ع')}
              className={`min-h-[42px] px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                displayCurrency === 'د.ع'
                  ? 'bg-[#0F766E] text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60'
              }`}
            >
              دينار عراقي (د.ع)
            </button>
            <button
              type="button"
              onClick={() => onChangeDisplayCurrency('$')}
              className={`min-h-[42px] px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                displayCurrency === '$'
                  ? 'bg-[#0F766E] text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60'
              }`}
            >
              دولار أمريكي ($)
            </button>
          </div>
        </div>

        {/* Exchange Rate Per $100 */}
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
            سعر صرف 100 دولار بالدينار العراقي
          </label>
          <div className="flex gap-2">
            <input
              type="number"
              min="10000"
              max="2000000"
              step="100"
              value={ratePer100Input}
              onChange={(e) => {
                setRatePer100Input(e.target.value);
                const val = Number(e.target.value);
                if (Number.isFinite(val) && val >= 10000 && val <= 2000000) {
                  applyRatePer100(val);
                }
              }}
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums font-bold"
            />
            <span className="inline-flex items-center px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0 whitespace-nowrap">
              د.ع / 100$
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {EXCHANGE_RATE_PRESETS.map((preset) => {
              const active = currentPer100 === preset.per100;
              return (
                <button
                  key={preset.per100}
                  type="button"
                  onClick={() => applyRatePer100(preset.per100)}
                  className={`min-h-[40px] px-2 py-1.5 rounded-xl border text-center transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:text-teal-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-mono font-bold tabular-nums">
                    {preset.per100.toLocaleString('en-US')}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">{preset.label}</div>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            1$ = {formatMoney(sanitizeRate(iqdPerUsd), 'د.ع')} · يُحفظ سعر الصرف على جهازك ويعمل دون إنترنت.
          </p>
        </div>

        {/* Instant Two-Way Converter */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
            <span>حاسبة تحويل سريعة</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                المبلغ بالدولار ($)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={usdInput}
                onChange={(e) => handleUsdChange(e.target.value)}
                placeholder="100"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                المبلغ بالدينار العراقي (د.ع)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={iqdInput}
                onChange={(e) => handleIqdChange(e.target.value)}
                placeholder="150000"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums font-semibold"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] cursor-pointer"
          >
            تم
          </button>
        </div>
      </div>
    </Modal>
  );
};
