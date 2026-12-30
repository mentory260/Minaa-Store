import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Cloud, CloudOff, LogIn, LogOut, Moon, Sun, Trash2, Database } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { EXCHANGE_RATE_PRESETS, formatMoney, sanitizeRate } from '../lib/format';
import { CURRENCIES, DualCurrency, ROLE_META, RoleType, UserProfile } from '../types';

interface Props {
  activeRole: RoleType;
  profile: UserProfile;
  displayCurrency: DualCurrency;
  iqdPerUsd: number;
  isCloudMode: boolean;
  isOnline: boolean;
  authLoading: boolean;
  darkMode: boolean;
  onToggleDark: () => void;
  onExitWorkspace: () => void;
  onChangeDisplayCurrency: (curr: DualCurrency) => void;
  onChangeRate: (nextIqdPerUsd: number) => void;
  onOpenCurrencyModal: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateProfile: (
    patch: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'defaultRole' | 'currency'>>
  ) => Promise<void>;
  onLoadSample: () => void;
  onClearLocal: () => void;
}

export const SettingsView: React.FC<Props> = ({
  activeRole,
  profile,
  displayCurrency,
  iqdPerUsd,
  isCloudMode,
  isOnline,
  authLoading,
  darkMode,
  onToggleDark,
  onExitWorkspace,
  onChangeDisplayCurrency,
  onChangeRate,
  onOpenCurrencyModal,
  onSignIn,
  onSignOut,
  onUpdateProfile,
  onLoadSample,
  onClearLocal,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [phone, setPhone] = useState(profile.phone);
  const [currency, setCurrency] = useState(profile.currency);
  const [ratePer100, setRatePer100] = useState(String(Math.round(sanitizeRate(iqdPerUsd) * 100)));
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setPhone(profile.phone);
    setCurrency(profile.currency);
  }, [profile.displayName, profile.phone, profile.currency]);

  useEffect(() => {
    setRatePer100(String(Math.round(sanitizeRate(iqdPerUsd) * 100)));
  }, [iqdPerUsd]);

  const handleApplyRate = (per100: number) => {
    if (!Number.isFinite(per100) || per100 < 10000 || per100 > 2000000) return;
    setRatePer100(String(Math.round(per100)));
    onChangeRate(per100 / 100);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile({ displayName, phone, currency, defaultRole: activeRole });
    if (currency === 'د.ع' || currency === '$') {
      onChangeDisplayCurrency(currency);
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const currentPer100 = Math.round(sanitizeRate(iqdPerUsd) * 100);

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          الإعدادات والمزامنة والعمل دون إنترنت
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          تحكم في حسابك، العملة الأساسية وسعر الصرف (IQD / USD)، المظهر، وتثبيت المنصة كتطبيق.
        </p>
      </div>

      {/* Sync & Account Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {isCloudMode && isOnline ? (
              <Cloud className="w-5 h-5 text-[#0F766E] dark:text-teal-400 mt-0.5 shrink-0" />
            ) : (
              <CloudOff className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            )}
            <div>
              <div className="font-bold text-sm text-slate-900 dark:text-white">
                {isCloudMode
                  ? isOnline
                    ? 'متصل ومزامن سحابياً عبر Firebase'
                    : 'غير متصل بالإنترنت — تُحفظ التعديلات محلياً وستُزامن تلقائياً'
                  : 'الوضع المحلي السريع (يعمل دون إنترنت على هذا الجهاز)'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isCloudMode ? profile.email : 'سجّل الدخول بحساب Google لمزامنة بياناتك عبر جميع أجهزتك وربطها بالمحلات والمندوبين والمستودعات.'}
              </div>
            </div>
          </div>

          {isCloudMode ? (
            <button
              type="button"
              onClick={() => void onSignOut()}
              disabled={authLoading}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              تسجيل الخروج
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onSignIn()}
              disabled={authLoading}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              تسجيل الدخول بـ Google
            </button>
          )}
        </div>
      </div>

      {/* Dual Currency IQD / USD Exchange Rate Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              إعدادات الدينار العراقي والدولار (IQD / USD)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              1$ = {formatMoney(sanitizeRate(iqdPerUsd), 'د.ع')} · {currentPer100.toLocaleString('en-US')} د.ع لكل 100$
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCurrencyModal}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-3.5 rounded-xl border border-[#0F766E] text-[#0F766E] dark:text-teal-400 text-xs font-semibold hover:bg-[#0F766E]/5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            فتح حاسبة الصرف
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              عملة العرض الحالية
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => onChangeDisplayCurrency('د.ع')}
                className={`min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer ${
                  displayCurrency === 'د.ع'
                    ? 'bg-[#0F766E] text-white'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                دينار عراقي (د.ع)
              </button>
              <button
                type="button"
                onClick={() => onChangeDisplayCurrency('$')}
                className={`min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer ${
                  displayCurrency === '$'
                    ? 'bg-[#0F766E] text-white'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                دولار أمريكي ($)
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              سعر 100 دولار بالدينار العراقي
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min="10000"
                max="2000000"
                step="100"
                value={ratePer100}
                onChange={(e) => {
                  setRatePer100(e.target.value);
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val >= 10000 && val <= 2000000) {
                    handleApplyRate(val);
                  }
                }}
                className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums font-bold"
              />
              <span className="inline-flex items-center px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0">
                د.ع
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {EXCHANGE_RATE_PRESETS.map((preset) => (
            <button
              key={preset.per100}
              type="button"
              onClick={() => handleApplyRate(preset.per100)}
              className={`min-h-[38px] px-2 py-1.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                currentPer100 === preset.per100
                  ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:text-teal-300 font-bold'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span className="font-mono tabular-nums">{preset.per100.toLocaleString('en-US')}</span>
              <span className="block text-[10px] text-slate-500 dark:text-slate-400">{preset.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Preferences Form */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
      >
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          تفضيلات الحساب
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              الاسم الظاهر
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              رقم الهاتف (خاص بك فقط)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              العملة الأساسية لتسجيل الدفتر
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              الواجهة الحالية المفتوحة
            </label>
            <div className="flex items-center justify-between gap-2 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                {ROLE_META[activeRole].label}
              </span>
              <button
                type="button"
                onClick={onExitWorkspace}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>خروج وتبديل</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            {saved ? 'تم حفظ التغييرات بنجاح' : ''}
          </span>
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] cursor-pointer"
          >
            حفظ الإعدادات
          </button>
        </div>
      </form>

      {/* Appearance & PWA Install */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            المظهر وتثبيت التطبيق
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            التطبيق يعمل بكفاءة على الهواتف والأجهزة اللوحية (iPad) والحواسيب مع أو بدون إنترنت.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleDark}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {darkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
          </button>
          <PWAInstallButton />
        </div>
      </div>

      {/* Local Mode Helpers */}
      {!isCloudMode && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            أدوات البيانات المحلية
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onLoadSample}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-[#0F766E] text-[#0F766E] dark:text-teal-400 text-sm font-medium hover:bg-[#0F766E]/5 cursor-pointer"
            >
              <Database className="w-4 h-4" />
              تحميل بيانات تجريبية
            </button>
            <button
              type="button"
              onClick={onClearLocal}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 text-sm font-medium hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              مسح البيانات المحلية
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
