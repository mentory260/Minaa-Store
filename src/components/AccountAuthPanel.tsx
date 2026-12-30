import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Store,
  Truck,
  User,
  Warehouse,
} from 'lucide-react';
import { AccountUser, OtpChallengeResponse } from '../hooks/useAccountAuth';
import { ROLE_META, RoleType } from '../types';

interface Props {
  whatsappConfigured: boolean | null;
  apiAvailable: boolean;
  loading: boolean;
  error: string | null;
  onClearError: () => void;
  onLogin: (username: string, password: string) => Promise<AccountUser | null>;
  onRequestOtp: (params: {
    username: string;
    password: string;
    phone: string;
    role: RoleType;
  }) => Promise<OtpChallengeResponse | null>;
  onResendOtp: (challengeId: string) => Promise<OtpChallengeResponse | null>;
  onVerifyOtp: (challengeId: string, otp: string) => Promise<AccountUser | null>;
  onAuthenticated: (user: AccountUser) => void;
}

type AuthMode = 'login' | 'register';

const ROLE_OPTIONS: Array<{ role: RoleType; icon: React.FC<{ className?: string }> }> = [
  { role: 'shop', icon: Store },
  { role: 'rep', icon: Truck },
  { role: 'distributor', icon: Warehouse },
];

export const AccountAuthPanel: React.FC<Props> = ({
  whatsappConfigured,
  apiAvailable,
  loading,
  error,
  onClearError,
  onLogin,
  onRequestOtp,
  onResendOtp,
  onVerifyOtp,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [showPassword, setShowPassword] = useState(false);

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register state
  const [regUsername, setRegUsername] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regRole, setRegRole] = useState<RoleType>('shop');
  const [localError, setLocalError] = useState<string | null>(null);

  // OTP Challenge state
  const [challenge, setChallenge] = useState<OtpChallengeResponse | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [expiresLeft, setExpiresLeft] = useState(0);
  const [resendLeft, setResendLeft] = useState(0);

  useEffect(() => {
    if (!challenge) return;
    const timer = setInterval(() => {
      setExpiresLeft((prev) => Math.max(0, prev - 1));
      setResendLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [challenge]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setLocalError(null);
    setChallenge(null);
    setOtpInput('');
    onClearError();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();
    if (!loginIdentifier.trim() || !loginPassword) {
      setLocalError('يرجى إدخال اسم المستخدم أو رقم الهاتف وكلمة المرور.');
      return;
    }
    const user = await onLogin(loginIdentifier.trim(), loginPassword);
    if (user) {
      setLoginPassword('');
      onAuthenticated(user);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();

    const username = regUsername.trim();
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
      setLocalError('اسم المستخدم يجب أن يكون 3 إلى 32 حرفاً إنجليزياً أو أرقاماً.');
      return;
    }
    if (!regPhone.trim()) {
      setLocalError('يرجى إدخال رقم هاتف واتساب صالح (مثال: 07701234567).');
      return;
    }
    if (regPassword.length < 8) {
      setLocalError('كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
      return;
    }
    if (regPassword !== regConfirm) {
      setLocalError('كلمتا المرور غير متطابقتين.');
      return;
    }

    const res = await onRequestOtp({
      username,
      password: regPassword,
      phone: regPhone.trim(),
      role: regRole,
    });
    if (res) {
      setChallenge(res);
      setExpiresLeft(res.expiresInSec);
      setResendLeft(res.resendAfterSec);
      setOtpInput('');
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setLocalError(null);
    onClearError();
    const cleaned = otpInput.replace(/\D/g, '');
    if (cleaned.length !== 6) {
      setLocalError('أدخل رمز التحقق المكون من 6 أرقام.');
      return;
    }
    const user = await onVerifyOtp(challenge.challengeId, cleaned);
    if (user) {
      setRegPassword('');
      setRegConfirm('');
      onAuthenticated(user);
    }
  };

  const handleResend = async () => {
    if (!challenge || resendLeft > 0 || loading) return;
    setLocalError(null);
    onClearError();
    const res = await onResendOtp(challenge.challengeId);
    if (res) {
      setChallenge(res);
      setExpiresLeft(res.expiresInSec);
      setResendLeft(res.resendAfterSec);
      setOtpInput('');
    }
  };

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const activeError = localError || error;

  return (
    <div className="w-full max-w-lg mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
      {/* Mode Switch */}
      {!challenge && (
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-[#0F766E] text-white'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-[#0F766E] text-white'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            حساب جديد (واتساب)
          </button>
        </div>
      )}

      {/* Honest Server Availability / Config Status */}
      {!apiAvailable && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            خادم الحسابات غير متصل حالياً (أنت تتصفح نسخة ثابتة أو دون إنترنت). يمكنك استخدام
            تبويب «دخول سريع للواجهة» بالعمل المحلي فوراً.
          </span>
        </div>
      )}

      {apiAvailable && mode === 'register' && whatsappConfigured === false && !challenge && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
          <MessageCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            إرسال كود واتساب الحقيقي غير مفعّل بعد على الخادم. يجب إضافة{' '}
            <span className="font-mono font-semibold" dir="ltr">
              WHATSAPP_ACCESS_TOKEN
            </span>{' '}
            و{' '}
            <span className="font-mono font-semibold" dir="ltr">
              WHATSAPP_PHONE_NUMBER_ID
            </span>{' '}
            في إعدادات الخادم السرية لتفعيل الإرسال.
          </span>
        </div>
      )}

      {activeError && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{activeError}</span>
        </div>
      )}

      {/* Login Form */}
      {mode === 'login' && !challenge && (
        <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              اسم المستخدم أو رقم الهاتف
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                dir="ltr"
                autoComplete="username"
                placeholder="username أو +9647701234567"
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                className="w-full min-h-[44px] pr-10 pl-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-right placeholder:text-right"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              كلمة المرور
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="current-password"
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full min-h-[44px] pr-10 pl-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-left"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute left-1 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !apiAvailable}
            className="w-full min-h-[46px] rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{loading ? 'جارٍ التحقق...' : 'دخول إلى واجهة عملي'}</span>
          </button>
        </form>
      )}

      {/* Register Form */}
      {mode === 'register' && !challenge && (
        <form onSubmit={(e) => void handleRegisterSubmit(e)} className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              اختر واجهة عملك
            </label>
            <div className="grid grid-cols-3 gap-2">
              {ROLE_OPTIONS.map(({ role, icon: Icon }) => {
                const active = regRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setRegRole(role)}
                    className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:text-teal-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{ROLE_META[role].shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              اسم المستخدم (بالإنجليزية بدون مسافات)
            </label>
            <input
              type="text"
              dir="ltr"
              autoComplete="username"
              placeholder="ali_store"
              value={regUsername}
              onChange={(e) => setRegUsername(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-left font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              رقم هاتف واتساب (لإرسال رمز التحقق OTP)
            </label>
            <input
              type="tel"
              dir="ltr"
              inputMode="tel"
              autoComplete="tel"
              placeholder="07701234567 أو +9647701234567"
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-left font-mono tabular-nums"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                كلمة المرور (8+ أحرف)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full min-h-[44px] pr-3 pl-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-left"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute left-1 top-1/2 -translate-y-1/2 min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-500 cursor-pointer"
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                تأكيد كلمة المرور
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="new-password"
                placeholder="••••••••"
                value={regConfirm}
                onChange={(e) => setRegConfirm(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-left"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !apiAvailable}
            className="w-full min-h-[46px] rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{loading ? 'جارٍ الإرسال عبر واتساب...' : 'إرسال رمز التحقق عبر واتساب'}</span>
          </button>
        </form>
      )}

      {/* WhatsApp OTP Verification Step */}
      {challenge && (
        <form onSubmit={(e) => void handleVerifySubmit(e)} className="space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              أدخل رمز التحقق من واتساب
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              تم إرسال رمز مكوّن من 6 أرقام إلى الرقم{' '}
              <span className="font-mono font-bold text-slate-900 dark:text-white" dir="ltr">
                {challenge.maskedPhone}
              </span>
            </p>
          </div>

          <div className="space-y-2">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              dir="ltr"
              placeholder="000000"
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full min-h-[54px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-center text-2xl font-mono font-bold tracking-[0.45em] tabular-nums"
            />
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>
                {expiresLeft > 0
                  ? `صلاحية الرمز: ${formatCountdown(expiresLeft)}`
                  : 'انتهت صلاحية الرمز'}
              </span>
              <button
                type="button"
                disabled={resendLeft > 0 || loading}
                onClick={() => void handleResend()}
                className="inline-flex items-center gap-1 text-[#0F766E] dark:text-teal-400 font-semibold disabled:text-slate-400 cursor-pointer disabled:cursor-not-allowed"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {resendLeft > 0 ? `إعادة الإرسال (${resendLeft}ث)` : 'إعادة إرسال الرمز'}
                </span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || otpInput.length !== 6 || expiresLeft === 0}
            className="w-full min-h-[46px] rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{loading ? 'جارٍ التأكيد...' : 'تأكيد الرمز وتفعيل الحساب'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setChallenge(null);
              setOtpInput('');
              setLocalError(null);
              onClearError();
            }}
            className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة لتعديل البيانات</span>
          </button>
        </form>
      )}
    </div>
  );
};
