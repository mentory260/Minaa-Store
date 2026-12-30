import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  authenticateUser,
  checkAndRecordLoginAttempt,
  checkAndRecordRateLimit,
  clearLoginAttempts,
  consumeChallengeAndCreateAccount,
  createPendingChallenge,
  findAccountConflict,
  generateOtpCode,
  getPendingChallenge,
  getUserBySessionToken,
  issueSession,
  isValidRole,
  isValidUsername,
  maskPhone,
  normalizePhoneE164,
  revokeSession,
  toPublicAccount,
  updateChallengeOtp,
} from './server/authStore.ts';
import { isWhatsAppConfigured, sendWhatsAppOtp } from './server/whatsapp.ts';

const PORT = 3000;
const isProd = process.env.NODE_ENV === 'production';

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;
  const match = /^Bearer\s+([a-f0-9]{64})$/i.exec(header.trim());
  return match ? match[1] : null;
}

function getClientIp(req: Request): string {
  return (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
}

function strField(body: unknown, key: string): string {
  if (!body || typeof body !== 'object') return '';
  const val = (body as Record<string, unknown>)[key];
  return typeof val === 'string' ? val : '';
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  app.use(express.json({ limit: '16kb' }));

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    res.json({ whatsappConfigured: isWhatsAppConfigured() });
  });

  app.post('/api/auth/register/request-otp', async (req: Request, res: Response) => {
    const username = strField(req.body, 'username').trim();
    const password = strField(req.body, 'password');
    const rawPhone = strField(req.body, 'phone');
    const rawRole = strField(req.body, 'role');

    if (!isValidUsername(username)) {
      res.status(400).json({
        error: 'اسم المستخدم يجب أن يكون بين 3 و32 حرفاً (أحرف إنجليزية، أرقام، نقطة أو شرطة).',
      });
      return;
    }

    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.' });
      return;
    }

    const phone = normalizePhoneE164(rawPhone);
    if (!phone) {
      res.status(400).json({
        error: 'رقم الهاتف غير صالح. مثال للعراق: 07701234567 أو +9647701234567.',
      });
      return;
    }

    if (!isValidRole(rawRole)) {
      res.status(400).json({ error: 'يرجى اختيار واجهة العمل (المحل أو المندوب أو المستودع).' });
      return;
    }

    const conflict = findAccountConflict(username, phone);
    if (conflict) {
      res.status(409).json({ error: conflict });
      return;
    }

    if (!isWhatsAppConfigured()) {
      res.status(503).json({
        notConfigured: true,
        error:
          'لم يتم تفعيل خدمة إرسال رسائل واتساب على الخادم بعد. يرجى إضافة WHATSAPP_ACCESS_TOKEN و WHATSAPP_PHONE_NUMBER_ID في الإعدادات السرية.',
      });
      return;
    }

    const rateError = checkAndRecordRateLimit(phone, getClientIp(req));
    if (rateError) {
      res.status(429).json({ error: rateError });
      return;
    }

    const otpCode = generateOtpCode();
    const sendResult = await sendWhatsAppOtp(phone, otpCode);
    if (!sendResult.ok) {
      res.status(sendResult.notConfigured ? 503 : 502).json({
        notConfigured: Boolean(sendResult.notConfigured),
        error: sendResult.error || 'تعذّر إرسال رمز التحقق عبر واتساب.',
      });
      return;
    }

    const challenge = createPendingChallenge({
      username,
      phone,
      role: rawRole,
      password,
      otpCode,
    });

    res.status(200).json({
      challengeId: challenge.challengeId,
      maskedPhone: maskPhone(phone),
      expiresInSec: challenge.expiresInSec,
      resendAfterSec: challenge.resendAfterSec,
    });
  });

  app.post('/api/auth/register/resend-otp', async (req: Request, res: Response) => {
    const challengeId = strField(req.body, 'challengeId').trim();
    if (!/^[a-f0-9]{36}$/.test(challengeId)) {
      res.status(400).json({ error: 'طلب التحقق غير صالح.' });
      return;
    }

    const ch = getPendingChallenge(challengeId);
    if (!ch) {
      res.status(404).json({ error: 'انتهت صلاحية طلب التسجيل. يرجى البدء من جديد.' });
      return;
    }

    const now = Date.now();
    if (now < ch.resendAvailableAt) {
      const waitSec = Math.ceil((ch.resendAvailableAt - now) / 1000);
      res.status(429).json({ error: `يرجى الانتظار ${waitSec} ثانية قبل إعادة إرسال الرمز.` });
      return;
    }

    if (!isWhatsAppConfigured()) {
      res.status(503).json({
        notConfigured: true,
        error: 'لم يتم تفعيل خدمة إرسال رسائل واتساب على الخادم بعد.',
      });
      return;
    }

    const rateError = checkAndRecordRateLimit(ch.phone, getClientIp(req));
    if (rateError) {
      res.status(429).json({ error: rateError });
      return;
    }

    const newOtp = generateOtpCode();
    const sendResult = await sendWhatsAppOtp(ch.phone, newOtp);
    if (!sendResult.ok) {
      res.status(sendResult.notConfigured ? 503 : 502).json({
        error: sendResult.error || 'تعذّر إعادة إرسال رمز التحقق.',
      });
      return;
    }

    const updated = updateChallengeOtp(challengeId, newOtp);
    if (!updated) {
      res.status(404).json({ error: 'انتهت صلاحية طلب التسجيل.' });
      return;
    }

    res.json({
      challengeId,
      maskedPhone: maskPhone(ch.phone),
      expiresInSec: updated.expiresInSec,
      resendAfterSec: updated.resendAfterSec,
    });
  });

  app.post('/api/auth/register/verify-otp', (req: Request, res: Response) => {
    const challengeId = strField(req.body, 'challengeId').trim();
    const otp = strField(req.body, 'otp').trim();

    if (!/^[a-f0-9]{36}$/.test(challengeId)) {
      res.status(400).json({ error: 'طلب التحقق غير صالح.' });
      return;
    }

    if (!/^[0-9]{6}$/.test(otp)) {
      res.status(400).json({ error: 'رمز التحقق يجب أن يتكون من 6 أرقام.' });
      return;
    }

    const result = consumeChallengeAndCreateAccount(challengeId, otp);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }

    const token = issueSession(result.account.id);
    res.status(201).json({
      token,
      user: toPublicAccount(result.account),
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const username = strField(req.body, 'username').trim();
    const password = strField(req.body, 'password');

    if (!username || !password) {
      res.status(400).json({ error: 'يرجى إدخال اسم المستخدم (أو رقم الهاتف) وكلمة المرور.' });
      return;
    }

    const loginLimitErr = checkAndRecordLoginAttempt(username, getClientIp(req));
    if (loginLimitErr) {
      res.status(429).json({ error: loginLimitErr });
      return;
    }

    const account = authenticateUser(username, password);
    if (!account) {
      res.status(401).json({ error: 'بيانات الدخول غير صحيحة.' });
      return;
    }

    clearLoginAttempts(username);
    const token = issueSession(account.id);
    res.json({
      token,
      user: toPublicAccount(account),
    });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    const user = getUserBySessionToken(token);
    if (!user) {
      res.status(401).json({ error: 'يرجى تسجيل الدخول.' });
      return;
    }
    res.json({ user });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    revokeSession(token);
    res.json({ ok: true });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mizan Commerce server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
