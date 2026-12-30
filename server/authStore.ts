import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type AccountRole = 'shop' | 'rep' | 'distributor';

export interface StoredAccount {
  id: string;
  username: string;
  usernameLower: string;
  phone: string;
  role: AccountRole;
  passwordSalt: string;
  passwordHash: string;
  phoneVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicAccount {
  id: string;
  username: string;
  phone: string;
  role: AccountRole;
  phoneVerified: boolean;
}

interface PendingOtpChallenge {
  id: string;
  username: string;
  usernameLower: string;
  phone: string;
  role: AccountRole;
  passwordSalt: string;
  passwordHash: string;
  otpHash: string;
  attempts: number;
  expiresAt: number;
  resendAvailableAt: number;
}

interface SessionRecord {
  userId: string;
  expiresAt: number;
}

interface PersistedData {
  users: StoredAccount[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'auth_store.json');

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const MAX_OTP_PER_HOUR_PHONE = 5;
const MAX_OTP_PER_HOUR_IP = 12;

const SESSION_SIGN_SECRET = process.env.AUTH_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const DUMMY_SALT = crypto.randomBytes(16).toString('hex');
const DUMMY_HASH = crypto.scryptSync('dummy-password-for-timing', DUMMY_SALT, 64).toString('hex');

const pendingChallenges = new Map<string, PendingOtpChallenge>();
const sessions = new Map<string, SessionRecord>();
const rateLog = new Map<string, number[]>();

function ensureStoreLoaded(): PersistedData {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { users: [] };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
    };
  } catch {
    return { users: [] };
  }
}

function persistStore(data: PersistedData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  const tmpPath = `${STORE_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { mode: 0o600, encoding: 'utf8' });
  fs.renameSync(tmpPath, STORE_PATH);
}

export function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(computed, expectedBuf);
}

function hashOtp(challengeId: string, otp: string): string {
  return crypto
    .createHmac('sha256', SESSION_SIGN_SECRET)
    .update(`${challengeId}:${otp}`)
    .digest('hex');
}

function verifyOtpHash(challengeId: string, otp: string, expectedHex: string): boolean {
  const computed = Buffer.from(hashOtp(challengeId, otp), 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function normalizePhoneE164(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!cleaned) return null;

  let normalized = cleaned;
  // Friendly normalization for Iraqi local mobile numbers: 07XXXXXXXXX -> +9647XXXXXXXXX
  if (/^07[0-9]{9}$/.test(normalized)) {
    normalized = `+964${normalized.slice(1)}`;
  } else if (/^7[0-9]{9}$/.test(normalized)) {
    normalized = `+964${normalized}`;
  } else if (/^00[1-9][0-9]{7,14}$/.test(normalized)) {
    normalized = `+${normalized.slice(2)}`;
  } else if (/^[1-9][0-9]{9,14}$/.test(normalized)) {
    normalized = `+${normalized}`;
  }

  if (!/^\+[1-9][0-9]{7,14}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function maskPhone(e164: string): string {
  if (e164.length <= 6) return e164;
  return `${e164.slice(0, 4)}••••${e164.slice(-3)}`;
}

export function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9._-]{3,32}$/.test(username);
}

export function isValidRole(role: unknown): role is AccountRole {
  return role === 'shop' || role === 'rep' || role === 'distributor';
}

export function checkAndRecordRateLimit(phone: string, ip: string): string | null {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;

  const prune = (key: string): number[] => {
    const arr = (rateLog.get(key) || []).filter((t) => t > cutoff);
    rateLog.set(key, arr);
    return arr;
  };

  const phoneHits = prune(`phone:${phone}`);
  if (phoneHits.length >= MAX_OTP_PER_HOUR_PHONE) {
    return 'تم تجاوز الحد المسموح لطلبات رمز التحقق لهذا الرقم. يرجى المحاولة بعد ساعة.';
  }

  const ipHits = prune(`ip:${ip}`);
  if (ipHits.length >= MAX_OTP_PER_HOUR_IP) {
    return 'تم إرسال طلبات كثيرة من هذا الجهاز. يرجى المحاولة بعد قليل.';
  }

  phoneHits.push(now);
  ipHits.push(now);
  return null;
}

const LOGIN_RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 10;

export function checkAndRecordLoginAttempt(identifier: string, ip: string): string | null {
  const now = Date.now();
  const cutoff = now - LOGIN_RATE_WINDOW_MS;

  const prune = (key: string): number[] => {
    const arr = (rateLog.get(key) || []).filter((t) => t > cutoff);
    rateLog.set(key, arr);
    return arr;
  };

  const idKey = `login_id:${identifier.trim().toLowerCase()}`;
  const ipKey = `login_ip:${ip}`;
  const idHits = prune(idKey);
  const ipHits = prune(ipKey);

  if (idHits.length >= MAX_LOGIN_ATTEMPTS || ipHits.length >= MAX_LOGIN_ATTEMPTS * 2) {
    return 'تم تجاوز عدد محاولات تسجيل الدخول. يرجى الانتظار 15 دقيقة والمحاولة مجدداً.';
  }

  idHits.push(now);
  ipHits.push(now);
  return null;
}

export function clearLoginAttempts(identifier: string): void {
  rateLog.delete(`login_id:${identifier.trim().toLowerCase()}`);
}

export function toPublicAccount(account: StoredAccount): PublicAccount {
  return {
    id: account.id,
    username: account.username,
    phone: account.phone,
    role: account.role,
    phoneVerified: account.phoneVerified,
  };
}

export function findAccountConflict(username: string, phone: string): string | null {
  const store = ensureStoreLoaded();
  const usernameLower = username.toLowerCase();
  if (store.users.some((u) => u.usernameLower === usernameLower)) {
    return 'اسم المستخدم مسجّل مسبقاً. اختر اسماً آخر أو سجّل الدخول.';
  }
  if (store.users.some((u) => u.phone === phone)) {
    return 'رقم الهاتف مسجّل بحساب آخر. يرجى تسجيل الدخول.';
  }
  return null;
}

export function createPendingChallenge(params: {
  username: string;
  phone: string;
  role: AccountRole;
  password: string;
  otpCode: string;
}): { challengeId: string; expiresInSec: number; resendAfterSec: number } {
  // Purge expired challenges first
  const now = Date.now();
  for (const [key, ch] of pendingChallenges.entries()) {
    if (ch.expiresAt <= now) pendingChallenges.delete(key);
  }

  const challengeId = crypto.randomBytes(18).toString('hex');
  const { salt, hash } = hashPassword(params.password);

  pendingChallenges.set(challengeId, {
    id: challengeId,
    username: params.username,
    usernameLower: params.username.toLowerCase(),
    phone: params.phone,
    role: params.role,
    passwordSalt: salt,
    passwordHash: hash,
    otpHash: hashOtp(challengeId, params.otpCode),
    attempts: 0,
    expiresAt: now + OTP_TTL_MS,
    resendAvailableAt: now + OTP_RESEND_COOLDOWN_MS,
  });

  return {
    challengeId,
    expiresInSec: Math.round(OTP_TTL_MS / 1000),
    resendAfterSec: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
  };
}

export function getPendingChallenge(challengeId: string): PendingOtpChallenge | null {
  const ch = pendingChallenges.get(challengeId);
  if (!ch) return null;
  if (ch.expiresAt <= Date.now()) {
    pendingChallenges.delete(challengeId);
    return null;
  }
  return ch;
}

export function updateChallengeOtp(challengeId: string, newOtpCode: string): {
  expiresInSec: number;
  resendAfterSec: number;
} | null {
  const ch = getPendingChallenge(challengeId);
  if (!ch) return null;
  const now = Date.now();
  ch.otpHash = hashOtp(challengeId, newOtpCode);
  ch.attempts = 0;
  ch.expiresAt = now + OTP_TTL_MS;
  ch.resendAvailableAt = now + OTP_RESEND_COOLDOWN_MS;
  return {
    expiresInSec: Math.round(OTP_TTL_MS / 1000),
    resendAfterSec: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
  };
}

export function consumeChallengeAndCreateAccount(
  challengeId: string,
  otpCode: string
): { ok: true; account: StoredAccount } | { ok: false; error: string } {
  const ch = getPendingChallenge(challengeId);
  if (!ch) {
    return { ok: false, error: 'انتهت صلاحية رمز التحقق. يرجى طلب رمز جديد.' };
  }

  if (ch.attempts >= OTP_MAX_ATTEMPTS) {
    pendingChallenges.delete(challengeId);
    return { ok: false, error: 'تم تجاوز عدد المحاولات المسموح بها. يرجى إعادة التسجيل.' };
  }

  ch.attempts += 1;
  if (!verifyOtpHash(challengeId, otpCode, ch.otpHash)) {
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - ch.attempts);
    if (remaining === 0) {
      pendingChallenges.delete(challengeId);
      return { ok: false, error: 'رمز التحقق غير صحيح. تم إلغاء الطلب، يرجى المحاولة مجدداً.' };
    }
    return { ok: false, error: `رمز التحقق غير صحيح. المحاولات المتبقية: ${remaining}` };
  }

  const store = ensureStoreLoaded();
  if (store.users.some((u) => u.usernameLower === ch.usernameLower || u.phone === ch.phone)) {
    pendingChallenges.delete(challengeId);
    return { ok: false, error: 'هذا الحساب مسجّل مسبقاً.' };
  }

  const nowIso = new Date().toISOString();
  const account: StoredAccount = {
    id: `acc_${crypto.randomBytes(12).toString('hex')}`,
    username: ch.username,
    usernameLower: ch.usernameLower,
    phone: ch.phone,
    role: ch.role,
    passwordSalt: ch.passwordSalt,
    passwordHash: ch.passwordHash,
    phoneVerified: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.users.push(account);
  persistStore(store);
  pendingChallenges.delete(challengeId);

  return { ok: true, account };
}

export function authenticateUser(identifier: string, password: string): StoredAccount | null {
  const trimmed = identifier.trim();
  if (!trimmed || !password) return null;

  const store = ensureStoreLoaded();
  const lower = trimmed.toLowerCase();
  const normalizedPhone = normalizePhoneE164(trimmed);

  const account = store.users.find(
    (u) => u.usernameLower === lower || (normalizedPhone !== null && u.phone === normalizedPhone)
  );

  if (!account) {
    // Constant-time dummy check to avoid username enumeration via timing
    verifyPassword(password, DUMMY_SALT, DUMMY_HASH);
    return null;
  }

  if (!verifyPassword(password, account.passwordSalt, account.passwordHash)) {
    return null;
  }

  return account;
}

export function issueSession(userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  sessions.set(tokenHash, {
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return rawToken;
}

export function getUserBySessionToken(rawToken: string | null): PublicAccount | null {
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);
  const sess = sessions.get(tokenHash);
  if (!sess) return null;
  if (sess.expiresAt <= Date.now()) {
    sessions.delete(tokenHash);
    return null;
  }
  const store = ensureStoreLoaded();
  const user = store.users.find((u) => u.id === sess.userId);
  return user ? toPublicAccount(user) : null;
}

export function revokeSession(rawToken: string | null): void {
  if (!rawToken) return;
  sessions.delete(hashSessionToken(rawToken));
}
