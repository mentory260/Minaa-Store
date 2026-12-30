import { useCallback, useEffect, useRef, useState } from 'react';
import { RoleType } from '../types';

export interface AccountUser {
  id: string;
  username: string;
  phone: string;
  role: RoleType;
  phoneVerified: boolean;
}

export interface OtpChallengeResponse {
  challengeId: string;
  maskedPhone: string;
  expiresInSec: number;
  resendAfterSec: number;
}

interface ApiErrorBody {
  error?: string;
  notConfigured?: boolean;
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function useAccountAuth() {
  // Keep custom session bearer token strictly in JS memory (never localStorage/sessionStorage).
  const tokenRef = useRef<string | null>(null);
  const [accountUser, setAccountUser] = useState<AccountUser | null>(null);
  const [whatsappConfigured, setWhatsappConfigured] = useState<boolean | null>(null);
  const [apiAvailable, setApiAvailable] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const checkStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', { method: 'GET' });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        setApiAvailable(false);
        setWhatsappConfigured(false);
        return;
      }
      const data = await parseJsonSafe<{ whatsappConfigured?: boolean }>(res);
      setApiAvailable(true);
      setWhatsappConfigured(Boolean(data?.whatsappConfigured));
    } catch {
      setApiAvailable(false);
      setWhatsappConfigured(false);
    }
  }, []);

  useEffect(() => {
    void checkStatus();
  }, [checkStatus]);

  const requestOtp = useCallback(
    async (params: {
      username: string;
      password: string;
      phone: string;
      role: RoleType;
    }): Promise<OtpChallengeResponse | null> => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/auth/register/request-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        const data = await parseJsonSafe<OtpChallengeResponse & ApiErrorBody>(res);
        if (!res.ok || !data?.challengeId) {
          if (data?.notConfigured) setWhatsappConfigured(false);
          setError(data?.error || 'تعذّر إرسال رمز التحقق عبر واتساب.');
          return null;
        }
        setWhatsappConfigured(true);
        return {
          challengeId: data.challengeId,
          maskedPhone: data.maskedPhone,
          expiresInSec: data.expiresInSec,
          resendAfterSec: data.resendAfterSec,
        };
      } catch {
        setApiAvailable(false);
        setError('تعذّر الاتصال بخادم المصادقة. تأكد من تشغيل التطبيق عبر الخادم مع الاتصال بالإنترنت.');
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const resendOtp = useCallback(async (challengeId: string): Promise<OtpChallengeResponse | null> => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/register/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId }),
      });
      const data = await parseJsonSafe<OtpChallengeResponse & ApiErrorBody>(res);
      if (!res.ok || !data?.challengeId) {
        setError(data?.error || 'تعذّر إعادة إرسال رمز التحقق.');
        return null;
      }
      return {
        challengeId: data.challengeId,
        maskedPhone: data.maskedPhone,
        expiresInSec: data.expiresInSec,
        resendAfterSec: data.resendAfterSec,
      };
    } catch {
      setError('تعذّر الاتصال بخادم المصادقة.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const verifyOtp = useCallback(
    async (challengeId: string, otp: string): Promise<AccountUser | null> => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/auth/register/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ challengeId, otp }),
        });
        const data = await parseJsonSafe<{ token?: string; user?: AccountUser } & ApiErrorBody>(res);
        if (!res.ok || !data?.token || !data?.user) {
          setError(data?.error || 'رمز التحقق غير صحيح أو منتهي الصلاحية.');
          return null;
        }
        tokenRef.current = data.token;
        setAccountUser(data.user);
        return data.user;
      } catch {
        setError('تعذّر الاتصال بخادم المصادقة.');
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const login = useCallback(
    async (username: string, password: string): Promise<AccountUser | null> => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = await parseJsonSafe<{ token?: string; user?: AccountUser } & ApiErrorBody>(res);
        if (!res.ok || !data?.token || !data?.user) {
          setError(data?.error || 'اسم المستخدم أو كلمة المرور غير صحيحة.');
          return null;
        }
        tokenRef.current = data.token;
        setAccountUser(data.user);
        return data.user;
      } catch {
        setApiAvailable(false);
        setError('تعذّر الاتصال بخادم المصادقة. يمكنك الدخول السريع للواجهة في الوضع المحلي.');
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    const token = tokenRef.current;
    tokenRef.current = null;
    setAccountUser(null);
    if (!token) return;
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // ignore network errors during sign out
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return {
    accountUser,
    whatsappConfigured,
    apiAvailable,
    loading,
    error,
    clearError,
    checkStatus,
    requestOtp,
    resendOtp,
    verifyOtp,
    login,
    logout,
  };
}
