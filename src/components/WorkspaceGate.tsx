import React, { useState } from 'react';
import {
  Cloud,
  KeyRound,
  LayoutGrid,
  LogIn,
  LogOut,
  Moon,
  Store,
  Sun,
  Truck,
  Warehouse,
  WifiOff,
} from 'lucide-react';
import { AccountAuthPanel } from './AccountAuthPanel';
import { AccountUser, OtpChallengeResponse } from '../hooks/useAccountAuth';
import { ROLE_META, RoleType } from '../types';

interface Props {
  darkMode: boolean;
  isOnline: boolean;
  isCloudMode: boolean;
  authLoading: boolean;
  userDisplayName: string;
  userEmail: string;
  whatsappConfigured: boolean | null;
  apiAvailable: boolean;
  accountLoading: boolean;
  accountError: string | null;
  onClearAccountError: () => void;
  onAccountLogin: (username: string, password: string) => Promise<AccountUser | null>;
  onAccountRequestOtp: (params: {
    username: string;
    password: string;
    phone: string;
    role: RoleType;
  }) => Promise<OtpChallengeResponse | null>;
  onAccountResendOtp: (challengeId: string) => Promise<OtpChallengeResponse | null>;
  onAccountVerifyOtp: (challengeId: string, otp: string) => Promise<AccountUser | null>;
  onAccountAuthenticated: (user: AccountUser) => void;
  onSelectRole: (role: RoleType) => void;
  onToggleDark: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const ROLE_CARDS: Array<{
  role: RoleType;
  icon: React.FC<{ className?: string }>;
  cta: string;
}> = [
  { role: 'shop', icon: Store, cta: 'دخول المحل' },
  { role: 'rep', icon: Truck, cta: 'دخول المندوب' },
  { role: 'distributor', icon: Warehouse, cta: 'دخول المستودع' },
];

export const WorkspaceGate: React.FC<Props> = ({
  darkMode,
  isOnline,
  isCloudMode,
  authLoading,
  userDisplayName,
  userEmail,
  whatsappConfigured,
  apiAvailable,
  accountLoading,
  accountError,
  onClearAccountError,
  onAccountLogin,
  onAccountRequestOtp,
  onAccountResendOtp,
  onAccountVerifyOtp,
  onAccountAuthenticated,
  onSelectRole,
  onToggleDark,
  onSignIn,
  onSignOut,
}) => {
  const [entryMode, setEntryMode] = useState<'account' | 'quick'>('account');

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex flex-col"
    >
      {/* Top Minimal Header */}
      <header className="h-[60px] px-4 sm:px-6 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="ميزان التجارة" className="w-8 h-8 rounded-lg shrink-0" />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            ميزان التجارة
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleDark}
          className="min-w-[42px] min-h-[42px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          aria-label={darkMode ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
        >
          {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </header>

      {/* Main Entry Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-10">
        <div className="w-full max-w-4xl space-y-6">
          <div className="text-center space-y-2 max-w-xl mx-auto">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {entryMode === 'account' ? 'الدخول والتسجيل عبر واتساب' : 'اختر واجهة عملك للدخول'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {entryMode === 'account'
                ? 'سجّل الدخول بحسابك أو أنشئ حساباً جديداً بتأكيد رقم هاتفك عبر كود OTP على واتساب.'
                : 'سيدخل التطبيق مباشرة إلى واجهتك المختارة دون عرض الواجهات الأخرى، ويمكنك التبديل في أي وقت.'}
            </p>
          </div>

          {/* Entry Mode Toggle */}
          <div className="max-w-lg mx-auto grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setEntryMode('account')}
              className={`min-h-[42px] px-3 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                entryMode === 'account'
                  ? 'bg-white dark:bg-slate-900 text-[#0F766E] dark:text-teal-400'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              <KeyRound className="w-4 h-4 shrink-0" />
              <span>حساب وواتساب OTP</span>
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('quick')}
              className={`min-h-[42px] px-3 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                entryMode === 'quick'
                  ? 'bg-white dark:bg-slate-900 text-[#0F766E] dark:text-teal-400'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>دخول سريع (محلي)</span>
            </button>
          </div>

          {entryMode === 'account' ? (
            <AccountAuthPanel
              whatsappConfigured={whatsappConfigured}
              apiAvailable={apiAvailable}
              loading={accountLoading}
              error={accountError}
              onClearError={onClearAccountError}
              onLogin={onAccountLogin}
              onRequestOtp={onAccountRequestOtp}
              onResendOtp={onAccountResendOtp}
              onVerifyOtp={onAccountVerifyOtp}
              onAuthenticated={onAccountAuthenticated}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {ROLE_CARDS.map(({ role, icon: Icon, cta }) => {
                const meta = ROLE_META[role];
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => onSelectRole(role)}
                    className="group text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0F766E] dark:hover:border-teal-500 rounded-2xl p-6 flex flex-col justify-between gap-6 transition-colors cursor-pointer"
                  >
                    <div className="space-y-4">
                      <div className="w-12 h-12 rounded-xl bg-[#0F766E]/10 dark:bg-teal-500/15 text-[#0F766E] dark:text-teal-400 flex items-center justify-center">
                        <Icon className="w-6 h-6" />
                      </div>
                      <div className="space-y-1.5">
                        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                          {meta.label}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                          {meta.subtitle}
                        </p>
                      </div>
                    </div>

                    <span className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#0F766E] group-hover:bg-[#115E59] text-white text-sm font-semibold transition-colors">
                      <LogIn className="w-4 h-4 shrink-0" />
                      <span>{cta}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Quiet Cloud Sync / Account Footer */}
          <div className="max-w-4xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 min-w-0">
              {!isOnline ? (
                <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              ) : (
                <Cloud className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
              )}
              <span className="truncate">
                {isCloudMode
                  ? `متصل بحساب ${userDisplayName}${userEmail ? ` (${userEmail})` : ''}`
                  : 'يعمل دون إنترنت على هذا الجهاز · أو اربط حساب Google للمزامنة السحابية'}
              </span>
            </div>

            {isCloudMode ? (
              <button
                type="button"
                onClick={() => void onSignOut()}
                disabled={authLoading}
                className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>خروج من Google</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onSignIn()}
                disabled={authLoading}
                className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl border border-[#0F766E] text-[#0F766E] dark:text-teal-400 text-xs sm:text-sm font-semibold hover:bg-[#0F766E]/5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>دخول Google للمزامنة</span>
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
