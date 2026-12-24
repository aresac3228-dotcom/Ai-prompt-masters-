import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-helium';

const MAX_INPUT_CHARS = 4000;
const MAX_SHORT_CHARS = 600;

const parsedMaxUsers = Number(process.env.MAX_ACTIVE_USERS);
const MAX_ACCOUNTS =
  Number.isFinite(parsedMaxUsers) && parsedMaxUsers >= 1 && parsedMaxUsers <= 5000
    ? Math.floor(parsedMaxUsers)
    : 50;

const MANUAL_PAUSE = process.env.APP_PAUSED === 'true';

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 40;
const AUTH_WINDOW_MS = 15 * 60_000;
const AUTH_MAX_ATTEMPTS = 15;
const REGISTER_WINDOW_MS = 60 * 60_000;
const REGISTER_MAX_PER_IP = 10;

const parsedDailyLimit = Number(process.env.DAILY_FREE_LIMIT);
const DAILY_FREE_LIMIT =
  Number.isFinite(parsedDailyLimit) && parsedDailyLimit >= 1 && parsedDailyLimit <= 500
    ? Math.floor(parsedDailyLimit)
    : 60;

const parsedGlobalLimit = Number(process.env.GLOBAL_DAILY_LIMIT);
const GLOBAL_DAILY_LIMIT =
  Number.isFinite(parsedGlobalLimit) && parsedGlobalLimit >= 1 && parsedGlobalLimit <= 5000
    ? Math.floor(parsedGlobalLimit)
    : 500;

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TERMS_VERSION = '2026-12-24';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface UserAccount {
  id: string;
  name: string;
  normalizedName: string;
  salt: string;
  passwordHash: Buffer;
  createdAt: string;
}

interface SessionPayload {
  sid: string;
  uid: string;
  name: string;
  termsVersion: string;
  acceptedAt: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  session?: SessionPayload;
}

// In-memory store keeps the app completely free with zero external paid database.
// Multiple users may share the same name as long as their passwords are different.
const accountsById = new Map<string, UserAccount>();
const accountIdsByName = new Map<string, string[]>();
const revokedSessions = new Set<string>();

const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const authBuckets = new Map<string, { count: number; resetAt: number }>();
const registerBuckets = new Map<string, { count: number; resetAt: number }>();
const dailyUsageByAccount = new Map<string, { day: string; used: number }>();
const dailyUsageByDevice = new Map<string, { day: string; used: number }>();
const dailyUsageByFingerprint = new Map<string, { day: string; used: number }>();
const QUOTA_COOKIE_NAME = 'pa_q';
let globalDailyUsage = { day: '', used: 0 };
let autoPausedForUsers = false;
let quotaPausedDay = '';

type PauseReason = 'users' | 'daily_cap' | 'manual' | null;

function getPauseState(): {
  paused: boolean;
  reason: PauseReason;
  message: string;
} {
  const today = getUtcDayKey();
  if (MANUAL_PAUSE) {
    return {
      paused: true,
      reason: 'manual',
      message: 'PlainAsk is temporarily paused by its owner right now. Please check back later.',
    };
  }
  if (autoPausedForUsers) {
    return {
      paused: true,
      reason: 'users',
      message:
        'PlainAsk has automatically paused itself because user demand went beyond the safe free limit. No charges apply — please check back later.',
    };
  }
  if (
    quotaPausedDay === today ||
    (globalDailyUsage.day === today && globalDailyUsage.used >= GLOBAL_DAILY_LIMIT)
  ) {
    return {
      paused: true,
      reason: 'daily_cap',
      message:
        'PlainAsk has automatically paused AI replies for the rest of today to stay within the free daily limit. It will reopen automatically tomorrow.',
    };
  }
  return { paused: false, reason: null, message: '' };
}

function maybeTripQuotaPause(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();
  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    quotaPausedDay = getUtcDayKey();
    console.warn('PlainAsk auto-paused AI calls for today after upstream quota limit signal.');
    return true;
  }
  return false;
}

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

function hashPassword(password: string, saltHex: string): Buffer {
  return crypto.scryptSync(password, saltHex, 64);
}

function verifyPasswordForAccount(account: UserAccount, candidate: string): boolean {
  const derived = hashPassword(candidate, account.salt);
  return crypto.timingSafeEqual(derived, account.passwordHash);
}

function findMatchingAccount(rawName: string, password: string): UserAccount | null {
  const key = normalizeName(rawName);
  const ids = accountIdsByName.get(key) || [];
  let matched: UserAccount | null = null;
  for (const id of ids) {
    const account = accountsById.get(id);
    if (account && verifyPasswordForAccount(account, password)) {
      matched = account;
    }
  }
  return matched;
}

function createAccount(rawName: string, password: string): UserAccount {
  const cleanName = rawName.trim().replace(/\s+/g, ' ');
  const norm = normalizeName(cleanName);
  const salt = crypto.randomBytes(16).toString('hex');
  const account: UserAccount = {
    id: crypto.randomUUID(),
    name: cleanName,
    normalizedName: norm,
    salt,
    passwordHash: hashPassword(password, salt),
    createdAt: new Date().toISOString(),
  };
  accountsById.set(account.id, account);
  const list = accountIdsByName.get(norm) || [];
  list.push(account.id);
  accountIdsByName.set(norm, list);
  return account;
}

function signToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.sid || !parsed.uid || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    if (revokedSessions.has(parsed.sid)) {
      return null;
    }
    if (!accountsById.has(parsed.uid)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

function getUtcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getUtcClockInfo() {
  const now = new Date();
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const mm = String(now.getUTCMinutes()).padStart(2, '0');
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0,
  );
  return {
    today: now.toISOString().slice(0, 10),
    serverTime24h: `${hh}:${mm}`,
    resetsAtUtc: '00:00 UTC',
    nextResetIso: new Date(nextMidnight).toISOString(),
    secondsUntilReset: Math.max(60, Math.ceil((nextMidnight - now.getTime()) / 1000)),
  };
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function signQuotaCookie(deviceId: string, day: string): string {
  const payload = `${deviceId}.${day}`;
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyQuotaCookie(raw?: string): string | null {
  if (!raw) return null;
  const parts = raw.split('.');
  if (parts.length !== 3) return null;
  const [deviceId, day, sig] = parts;
  if (!deviceId || !day || !sig) return null;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${deviceId}.${day}`)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  return deviceId;
}

function resolveQuotaKeys(
  req: Request,
  res?: Response,
): { deviceKey: string; fingerprintKey: string } {
  const clock = getUtcClockInfo();
  const cookies = parseCookies(req.headers.cookie);
  let deviceKey = verifyQuotaCookie(cookies[QUOTA_COOKIE_NAME]) || '';

  if (!deviceKey && res) {
    deviceKey = crypto.randomBytes(16).toString('hex');
    const signed = signQuotaCookie(deviceKey, clock.today);
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const attrs = [
      `${QUOTA_COOKIE_NAME}=${encodeURIComponent(signed)}`,
      'Path=/',
      'HttpOnly',
      `Max-Age=${clock.secondsUntilReset}`,
      isHttps ? 'SameSite=None; Secure' : 'SameSite=Lax',
    ];
    res.setHeader('Set-Cookie', attrs.join('; '));
  }

  // Browser connection + agent fingerprint catches same-device clone accounts even in incognito/private windows.
  const ip = req.ip || 'unknown';
  const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : 'unknown';
  const fingerprintKey = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${ip}|${ua}`)
    .digest('hex');

  return { deviceKey, fingerprintKey };
}

function getCountForDay(
  map: Map<string, { day: string; used: number }>,
  key: string | undefined,
  today: string,
): number {
  if (!key) return 0;
  const entry = map.get(key);
  return entry && entry.day === today ? entry.used : 0;
}

function setCountForDay(
  map: Map<string, { day: string; used: number }>,
  key: string | undefined,
  today: string,
  value: number,
): void {
  if (!key) return;
  map.set(key, { day: today, used: Math.max(0, value) });
  if (map.size > 2000) {
    for (const [k, v] of map.entries()) {
      if (v.day !== today) map.delete(k);
    }
  }
}

function getUsageInfo(
  accountId?: string,
  deviceKey?: string,
  fingerprintKey?: string,
): {
  used: number;
  remaining: number;
  limit: number;
  resetDay: string;
  serverTime24h: string;
  resetsAtUtc: string;
  nextResetIso: string;
} {
  const clock = getUtcClockInfo();
  const accountUsed = getCountForDay(dailyUsageByAccount, accountId, clock.today);
  const deviceUsed = getCountForDay(dailyUsageByDevice, deviceKey, clock.today);
  const fpUsed = getCountForDay(dailyUsageByFingerprint, fingerprintKey, clock.today);
  const used = Math.max(accountUsed, deviceUsed, fpUsed);
  return {
    used,
    remaining: Math.max(0, DAILY_FREE_LIMIT - used),
    limit: DAILY_FREE_LIMIT,
    resetDay: clock.today,
    serverTime24h: clock.serverTime24h,
    resetsAtUtc: clock.resetsAtUtc,
    nextResetIso: clock.nextResetIso,
  };
}

function consumeFreeUse(
  accountId: string,
  deviceKey?: string,
  fingerprintKey?: string,
): {
  ok: boolean;
  reason?: 'user' | 'global';
  usage: ReturnType<typeof getUsageInfo>;
} {
  const clock = getUtcClockInfo();
  if (globalDailyUsage.day !== clock.today) {
    globalDailyUsage = { day: clock.today, used: 0 };
  }
  if (globalDailyUsage.used >= GLOBAL_DAILY_LIMIT) {
    return { ok: false, reason: 'global', usage: getUsageInfo(accountId, deviceKey, fingerprintKey) };
  }

  const accountUsed = getCountForDay(dailyUsageByAccount, accountId, clock.today);
  const deviceUsed = getCountForDay(dailyUsageByDevice, deviceKey, clock.today);
  const fpUsed = getCountForDay(dailyUsageByFingerprint, fingerprintKey, clock.today);
  const used = Math.max(accountUsed, deviceUsed, fpUsed);

  if (used >= DAILY_FREE_LIMIT) {
    return { ok: false, reason: 'user', usage: getUsageInfo(accountId, deviceKey, fingerprintKey) };
  }

  const nextUsed = used + 1;
  globalDailyUsage.used += 1;
  setCountForDay(dailyUsageByAccount, accountId, clock.today, nextUsed);
  setCountForDay(dailyUsageByDevice, deviceKey, clock.today, nextUsed);
  setCountForDay(dailyUsageByFingerprint, fingerprintKey, clock.today, nextUsed);

  return { ok: true, usage: getUsageInfo(accountId, deviceKey, fingerprintKey) };
}

function refundFreeUse(accountId: string, deviceKey?: string, fingerprintKey?: string): void {
  const today = getUtcDayKey();
  if (globalDailyUsage.day === today && globalDailyUsage.used > 0) {
    globalDailyUsage.used -= 1;
  }
  const acct = getCountForDay(dailyUsageByAccount, accountId, today);
  if (acct > 0) setCountForDay(dailyUsageByAccount, accountId, today, acct - 1);
  const dev = getCountForDay(dailyUsageByDevice, deviceKey, today);
  if (dev > 0) setCountForDay(dailyUsageByDevice, deviceKey, today, dev - 1);
  const fp = getCountForDay(dailyUsageByFingerprint, fingerprintKey, today);
  if (fp > 0) setCountForDay(dailyUsageByFingerprint, fingerprintKey, today, fp - 1);
}

function checkRateLimit(
  map: Map<string, { count: number; resetAt: number }>,
  key: string,
  windowMs: number,
  maxCount: number,
): boolean {
  const now = Date.now();
  const bucket = map.get(key);
  if (!bucket || now >= bucket.resetAt) {
    map.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxCount) {
    return false;
  }
  bucket.count += 1;
  if (map.size > 1000) {
    for (const [k, v] of map.entries()) {
      if (now >= v.resetAt) map.delete(k);
    }
  }
  return true;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const pause = getPauseState();
  if (pause.paused && (pause.reason === 'manual' || pause.reason === 'users')) {
    res.status(503).json({
      error: pause.message,
      paused: true,
      pauseReason: pause.reason,
    });
    return;
  }
  const token = extractBearerToken(req);
  const session = token ? verifyToken(token) : null;
  if (!session) {
    res.status(401).json({ error: 'Please sign in first to use the AI guide.' });
    return;
  }
  req.session = session;
  next();
}

function clampText(value: unknown, maxLen: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : '';
}

function extractErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 401,
      message: 'Please check that your Gemini API key is configured in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return {
      status: 429,
      message: 'The AI service is briefly busy. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: 'Something went wrong while asking the AI guide. Please try again.',
  };
}

function parseJsonSafe<T>(text: string | undefined, fallbackLabel: string): T {
  const cleaned = (text ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  if (!cleaned) {
    throw new Error(`Empty response returned for ${fallbackLabel}.`);
  }
  return JSON.parse(cleaned) as T;
}

async function runStructuredInteraction<T>(
  systemInstruction: string,
  input: string,
  schema: Record<string, unknown>,
  label: string,
): Promise<T> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('API_KEY_INVALID');
  }

  const interaction = await ai.interactions.create({
    model: MODEL,
    input,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
    store: false,
  });

  return parseJsonSafe<T>(interaction.output_text, label);
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=()');
  next();
});
app.use(express.json({ limit: '100kb' }));
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid request format.' });
    return;
  }
  next(err);
});

app.use('/api', (req, res, next) => {
  const key = req.ip || 'unknown';
  if (!checkRateLimit(rateBuckets, key, RATE_WINDOW_MS, RATE_MAX_REQUESTS)) {
    res.status(429).json({
      error: 'You are sending requests very quickly. Please wait a minute and try again.',
    });
    return;
  }
  next();
});

// Authentication & per-user free-tier status
app.get('/api/auth/status', (req: AuthenticatedRequest, res: Response) => {
  const token = extractBearerToken(req);
  const session = token ? verifyToken(token) : null;
  const pause = getPauseState();
  const { deviceKey, fingerprintKey } = resolveQuotaKeys(req, res);
  res.json({
    configured: accountsById.size > 0,
    usingEnvPasscode: false,
    authenticated: session !== null,
    userName: session?.name || '',
    termsVersion: TERMS_VERSION,
    usage: getUsageInfo(session?.uid, deviceKey, fingerprintKey),
    paused: pause.paused,
    pauseReason: pause.reason,
    pauseMessage: pause.message,
  });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const pause = getPauseState();
  if (pause.paused && (pause.reason === 'manual' || pause.reason === 'users')) {
    res.status(503).json({
      error: pause.message,
      paused: true,
      pauseReason: pause.reason,
    });
    return;
  }

  const ipKey = req.ip || 'unknown';
  if (!checkRateLimit(registerBuckets, ipKey, REGISTER_WINDOW_MS, REGISTER_MAX_PER_IP)) {
    res.status(429).json({
      error: 'Too many new accounts created from this connection. Please sign in or try again later.',
    });
    return;
  }

  if (accountsById.size >= MAX_ACCOUNTS) {
    autoPausedForUsers = true;
    console.warn(`PlainAsk auto-paused: user limit (${MAX_ACCOUNTS}) exceeded.`);
    const nextPause = getPauseState();
    res.status(503).json({
      error: nextPause.message,
      paused: true,
      pauseReason: nextPause.reason,
    });
    return;
  }

  const displayName = clampText(req.body?.displayName, 60);
  const password = clampText(req.body?.passcode, 128);
  const acceptedTerms = req.body?.acceptedTerms === true;

  if (!acceptedTerms) {
    res.status(400).json({
      error: 'Please tick the box to accept the Terms, Privacy & AI Notice first.',
    });
    return;
  }
  if (displayName.length < 2) {
    res.status(400).json({ error: 'Please enter a name with at least 2 characters.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Please choose a password with at least 6 characters.' });
    return;
  }

  // Allow duplicate names ONLY when passwords differ.
  const exactDuplicate = findMatchingAccount(displayName, password);
  if (exactDuplicate) {
    res.status(409).json({
      error:
        'Someone already uses this name with the exact same password. Please choose a different password (or switch to Sign in if that is you).',
    });
    return;
  }

  const { deviceKey, fingerprintKey } = resolveQuotaKeys(req, res);
  const account = createAccount(displayName, password);
  const session: SessionPayload = {
    sid: crypto.randomBytes(16).toString('hex'),
    uid: account.id,
    name: account.name,
    termsVersion: TERMS_VERSION,
    acceptedAt: new Date().toISOString(),
    exp: Date.now() + SESSION_TTL_MS,
  };

  res.status(201).json({
    token: signToken(session),
    userName: session.name,
    termsVersion: session.termsVersion,
    acceptedAt: session.acceptedAt,
    usage: getUsageInfo(account.id, deviceKey, fingerprintKey),
  });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const pause = getPauseState();
  if (pause.paused && (pause.reason === 'manual' || pause.reason === 'users')) {
    res.status(503).json({
      error: pause.message,
      paused: true,
      pauseReason: pause.reason,
    });
    return;
  }

  const ipKey = req.ip || 'unknown';
  if (!checkRateLimit(authBuckets, ipKey, AUTH_WINDOW_MS, AUTH_MAX_ATTEMPTS)) {
    res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes and try again.' });
    return;
  }

  const displayName = clampText(req.body?.displayName, 60);
  const password = clampText(req.body?.passcode, 128);
  const acceptedTerms = req.body?.acceptedTerms === true;

  if (!acceptedTerms) {
    res.status(400).json({
      error: 'Please tick the box to accept the Terms, Privacy & AI Notice first.',
    });
    return;
  }
  if (!displayName || !password) {
    res.status(400).json({ error: 'Please enter both your name and password.' });
    return;
  }

  const account = findMatchingAccount(displayName, password);
  if (!account) {
    res.status(401).json({
      error:
        'No matching account was found for that name and password. Double-check your details or choose Create account.',
    });
    return;
  }

  const { deviceKey, fingerprintKey } = resolveQuotaKeys(req, res);
  const session: SessionPayload = {
    sid: crypto.randomBytes(16).toString('hex'),
    uid: account.id,
    name: account.name,
    termsVersion: TERMS_VERSION,
    acceptedAt: new Date().toISOString(),
    exp: Date.now() + SESSION_TTL_MS,
  };

  res.json({
    token: signToken(session),
    userName: session.name,
    termsVersion: session.termsVersion,
    acceptedAt: session.acceptedAt,
    usage: getUsageInfo(account.id, deviceKey, fingerprintKey),
  });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  const session = token ? verifyToken(token) : null;
  if (session) {
    revokedSessions.add(session.sid);
    if (revokedSessions.size > 5000) {
      revokedSessions.clear();
    }
  }
  res.json({ ok: true });
});

function enforceDailyFreeTier(
  req: AuthenticatedRequest,
  res: Response,
): { accountId: string; deviceKey: string; fingerprintKey: string } | null {
  const { deviceKey, fingerprintKey } = resolveQuotaKeys(req, res);
  const pause = getPauseState();
  if (pause.paused) {
    res.status(pause.reason === 'daily_cap' ? 429 : 503).json({
      error: pause.message,
      paused: true,
      pauseReason: pause.reason,
      usage: getUsageInfo(req.session?.uid, deviceKey, fingerprintKey),
    });
    return null;
  }

  const accountId = req.session?.uid;
  if (!accountId) {
    res.status(401).json({ error: 'Please sign in first to use the AI guide.' });
    return null;
  }
  const result = consumeFreeUse(accountId, deviceKey, fingerprintKey);
  if (!result.ok) {
    const message =
      result.reason === 'global'
        ? 'PlainAsk has automatically paused AI replies for the rest of today to stay within the free daily limit. It resets at 00:00 UTC.'
        : `You have used all ${result.usage.limit} free tries for today (24-hour UTC day). Your remaining balance resets at 00:00 UTC — signing out or creating another account today will not grant extra tries.`;
    res.status(429).json({
      error: message,
      paused: result.reason === 'global',
      pauseReason: result.reason === 'global' ? 'daily_cap' : null,
      usage: result.usage,
    });
    return null;
  }
  return { accountId, deviceKey, fingerprintKey };
}

app.post('/api/clarify', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const casualInput = clampText(req.body?.casualInput, MAX_INPUT_CHARS);
  if (!casualInput) {
    res.status(400).json({ error: 'Please type or speak what you need help with first.' });
    return;
  }

  const quota = enforceDailyFreeTier(req, res);
  if (!quota) return;
  const { accountId, deviceKey, fingerprintKey } = quota;

  try {
    const systemInstruction = `You are a warm, extraordinarily patient teacher helping someone who is new to AI and technology.
Never use technical jargon like "system prompt", "few-shot", "parameters", "tokens", "syntax error", or "hallucination".
Your job right now is Step 1: check that you understood what the person meant before writing their prompt.
Offer 2 or 3 clear, everyday interpretations of what they might mean (the first being the most likely).
Also ask one short, gentle clarifying question with 3 or 4 simple tap-to-answer options so they feel comfortable choosing without typing a lot.
If their input includes code or asks about code/programming, set looksLikeCode to true.`;

    const schema = {
      type: 'object',
      properties: {
        understoodSummary: {
          type: 'string',
          description: 'One friendly sentence echoing what the user probably wants in simple words.',
        },
        category: {
          type: 'string',
          description: 'Short plain label like Email, Everyday Question, Simple Code, Planning, Reading Help, or Writing.',
        },
        looksLikeCode: {
          type: 'boolean',
          description: 'True if the user mentioned code, formulas, or programming.',
        },
        possibleMeanings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: {
                type: 'string',
                description: 'Short plain-English "Did you mean..." option title (under 10 words).',
              },
              description: {
                type: 'string',
                description: 'One simple sentence explaining this interpretation warmly.',
              },
            },
            required: ['id', 'title', 'description'],
          },
        },
        clarifyingQuestion: {
          type: 'string',
          description: 'One gentle optional question to help narrow it down (under 15 words).',
        },
        clarifyingOptions: {
          type: 'array',
          items: { type: 'string' },
          description: '3 or 4 short everyday choices the user can tap.',
        },
      },
      required: [
        'understoodSummary',
        'category',
        'looksLikeCode',
        'possibleMeanings',
        'clarifyingQuestion',
        'clarifyingOptions',
      ],
    };

    const result = await runStructuredInteraction<Record<string, unknown>>(
      systemInstruction,
      `The person typed in casual everyday words: "${casualInput}". Check what they meant gently.`,
      schema,
      'clarify',
    );

    res.json({ ...result, usage: getUsageInfo(accountId, deviceKey, fingerprintKey) });
  } catch (err) {
    refundFreeUse(accountId, deviceKey, fingerprintKey);
    console.error('Error in /api/clarify:', err);
    if (maybeTripQuotaPause(err)) {
      const pause = getPauseState();
      res.status(503).json({ error: pause.message, paused: true, pauseReason: pause.reason, usage: getUsageInfo(accountId, deviceKey, fingerprintKey) });
      return;
    }
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message, usage: getUsageInfo(accountId, deviceKey, fingerprintKey) });
  }
});

app.post('/api/craft-prompt', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const casualInput = clampText(req.body?.casualInput, MAX_INPUT_CHARS);
  const chosenMeaning = clampText(req.body?.chosenMeaning, MAX_SHORT_CHARS);
  const clarifyingAnswer = clampText(req.body?.clarifyingAnswer, MAX_SHORT_CHARS);
  const userDraft = clampText(req.body?.userDraft, MAX_INPUT_CHARS);

  if (!casualInput || !chosenMeaning) {
    res.status(400).json({ error: 'Please share your words and pick what you meant first.' });
    return;
  }

  const quota = enforceDailyFreeTier(req, res);
  if (!quota) return;
  const { accountId, deviceKey, fingerprintKey } = quota;

  try {
    const systemInstruction = `You are a patient, practical AI coach teaching beginners how to write clear prompts in everyday language.
Zero jargon. Short, clear sentences. Warm, respectful tone — never patronizing.

Build a crisp, genuinely helpful, well-crafted prompt that the user can copy and paste into any AI.
Then break it down into 3 to 4 simple building blocks showing:
- label (e.g., "Who is asking", "What you want", "Tone and length", "Helpful detail")
- fromYourWords (what they casually said or implied)
- improvedPart (the exact clearer phrase used in the crafted prompt)
- whyItHelps (one plain sentence on why AI understands this better)

If the user also supplied a practice draft (userDraft), evaluate its meaning match on a 0–100 scale:
- 80 to 100 -> status "strong", verdictLabel "Strong match"
- 60 to 79 -> status "acceptable", verdictLabel "Good enough to work — let's polish it" (explicitly reassure them that 60–70%+ meaning is acceptable to get a useful answer, while kindly preferring the clearer version so they learn the practical habit!)
- 0 to 59 -> status "needs_work", verdictLabel "Almost there — needs a few details"`;

    const schema = {
      type: 'object',
      properties: {
        craftedPrompt: {
          type: 'string',
          description: 'The clear, ready-to-copy prompt written in natural, polite, plain English.',
        },
        simpleExplanation: {
          type: 'string',
          description: 'One or two short plain sentences summarizing how their casual words became a clear request.',
        },
        parts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              fromYourWords: { type: 'string' },
              improvedPart: { type: 'string' },
              whyItHelps: { type: 'string' },
            },
            required: ['label', 'fromYourWords', 'improvedPart', 'whyItHelps'],
          },
        },
        oneTipToRemember: {
          type: 'string',
          description: 'One simple golden rule the learner can reuse next time.',
        },
        hasPracticeFeedback: {
          type: 'boolean',
          description: 'True only if the user provided a non-empty userDraft.',
        },
        practiceScore: {
          type: 'integer',
          description: 'Meaning match percentage 0 to 100 if userDraft was provided, otherwise 0.',
        },
        practiceStatus: {
          type: 'string',
          description: 'One of: needs_work, acceptable, strong.',
        },
        practiceVerdict: {
          type: 'string',
          description: 'Plain status label for the score.',
        },
        practiceSummary: {
          type: 'string',
          description: 'Kind, specific feedback explaining what they got right and why the polished version is even clearer.',
        },
      },
      required: [
        'craftedPrompt',
        'simpleExplanation',
        'parts',
        'oneTipToRemember',
        'hasPracticeFeedback',
        'practiceScore',
        'practiceStatus',
        'practiceVerdict',
        'practiceSummary',
      ],
    };

    const userMessage = [
      `Original casual words: "${casualInput}"`,
      `Confirmed meaning: "${chosenMeaning}"`,
      clarifyingAnswer ? `Extra preference chosen: "${clarifyingAnswer}"` : '',
      userDraft ? `Learner's own practice prompt attempt: "${userDraft}"` : 'No practice draft provided.',
    ]
      .filter(Boolean)
      .join('\n');

    const result = await runStructuredInteraction<Record<string, unknown>>(
      systemInstruction,
      userMessage,
      schema,
      'craft-prompt',
    );

    res.json({ ...result, usage: getUsageInfo(accountId, deviceKey, fingerprintKey) });
  } catch (err) {
    refundFreeUse(accountId, deviceKey, fingerprintKey);
    console.error('Error in /api/craft-prompt:', err);
    if (maybeTripQuotaPause(err)) {
      const pause = getPauseState();
      res.status(503).json({ error: pause.message, paused: true, pauseReason: pause.reason, usage: getUsageInfo(accountId, deviceKey, fingerprintKey) });
      return;
    }
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message, usage: getUsageInfo(accountId, deviceKey, fingerprintKey) });
  }
});

app.post('/api/check-attempt', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const mode = req.body?.mode === 'code' ? 'code' : 'prompt';
  const intendedMeaning = clampText(req.body?.intendedMeaning, MAX_SHORT_CHARS);
  const userAttempt = clampText(req.body?.userAttempt, MAX_INPUT_CHARS);
  const contextLabel = clampText(req.body?.contextLabel, MAX_SHORT_CHARS);

  if (!intendedMeaning || !userAttempt) {
    res.status(400).json({ error: 'Please share both what you meant and your attempt.' });
    return;
  }

  const quota = enforceDailyFreeTier(req, res);
  if (!quota) return;
  const { accountId, deviceKey, fingerprintKey } = quota;

  try {
    const systemInstruction = `You are a patient, practical coach evaluating a beginner's ${
      mode === 'code' ? 'simple code or logic' : 'AI prompt'
    } against what they meant to say.

Apply this exact fair scoring philosophy:
- Evaluate based on MEANING and whether it gets the core idea across practically, NOT strict perfection.
- 80 to 100: status = "strong", acceptsAsWorking = true, verdictTitle = "Strong match"
- 60 to 79: status = "acceptable", acceptsAsWorking = true, verdictTitle = "Acceptable — recommended to correct". Reassure the learner warmly: reaching 60%–70%+ meaning is okay and workable, AND still show the clearer corrected version so they learn practically how to do it properly.
- 0 to 59: status = "needs_work", acceptsAsWorking = false, verdictTitle = "Needs a closer look". Gently explain what important piece is missing so they can try again without feeling discouraged.

Always provide:
- correctedVersion: a clean, properly written ${
      mode === 'code' ? 'code snippet (with brief plain comments if helpful)' : 'prompt'
    }
- keyDifferences: 1 to 3 simple comparisons showing what they had, the better way, and why in plain everyday English
- encouragementTip: one memorable takeaway for next time
- previewNote: a short 1-sentence note describing what an AI would actually do differently with the corrected version.`;

    const schema = {
      type: 'object',
      properties: {
        meaningScore: {
          type: 'integer',
          description: 'Honest 0 to 100 score for how closely the attempt matches the intended meaning.',
        },
        status: {
          type: 'string',
          description: 'Must be exactly one of: needs_work, acceptable, strong.',
        },
        acceptsAsWorking: {
          type: 'boolean',
          description: 'True if meaningScore is 60 or higher.',
        },
        verdictTitle: {
          type: 'string',
          description: 'Plain-English verdict title.',
        },
        patientMessage: {
          type: 'string',
          description: 'Two gentle sentences explaining the score and why the correction helps them learn.',
        },
        correctedVersion: {
          type: 'string',
          description: 'The clean corrected code or prompt.',
        },
        keyDifferences: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              area: { type: 'string' },
              whatYouHad: { type: 'string' },
              betterWay: { type: 'string' },
              reason: { type: 'string' },
            },
            required: ['area', 'whatYouHad', 'betterWay', 'reason'],
          },
        },
        encouragementTip: {
          type: 'string',
          description: 'One practical lesson to remember next time.',
        },
        previewNote: {
          type: 'string',
          description: 'How an AI responds better with the corrected version.',
        },
      },
      required: [
        'meaningScore',
        'status',
        'acceptsAsWorking',
        'verdictTitle',
        'patientMessage',
        'correctedVersion',
        'keyDifferences',
        'encouragementTip',
        'previewNote',
      ],
    };

    const userMessage = [
      contextLabel ? `Lesson context: ${contextLabel}` : '',
      `Type: ${mode === 'code' ? 'Code with meaning' : 'Prompt wording'}`,
      `What the person meant: "${intendedMeaning}"`,
      `What the person wrote:\n${userAttempt}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const result = await runStructuredInteraction<{
      meaningScore: number;
      status: string;
      acceptsAsWorking: boolean;
      verdictTitle: string;
      patientMessage: string;
      correctedVersion: string;
      keyDifferences: Array<{ area: string; whatYouHad: string; betterWay: string; reason: string }>;
      encouragementTip: string;
      previewNote: string;
    }>(systemInstruction, userMessage, schema, 'check-attempt');

    const clampedScore = Math.max(0, Math.min(100, Math.round(result.meaningScore)));
    const normalizedStatus =
      clampedScore >= 80 ? 'strong' : clampedScore >= 60 ? 'acceptable' : 'needs_work';

    res.json({
      ...result,
      meaningScore: clampedScore,
      status: normalizedStatus,
      acceptsAsWorking: clampedScore >= 60,
      usage: getUsageInfo(accountId, deviceKey, fingerprintKey),
    });
  } catch (err) {
    refundFreeUse(accountId, deviceKey, fingerprintKey);
    console.error('Error in /api/check-attempt:', err);
    if (maybeTripQuotaPause(err)) {
      const pause = getPauseState();
      res.status(503).json({ error: pause.message, paused: true, pauseReason: pause.reason, usage: getUsageInfo(accountId, deviceKey, fingerprintKey) });
      return;
    }
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message, usage: getUsageInfo(accountId, deviceKey, fingerprintKey) });
  }
});

app.post('/api/preview-ai-reply', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const prompt = clampText(req.body?.prompt, MAX_INPUT_CHARS);
  if (!prompt) {
    res.status(400).json({ error: 'No prompt provided to preview.' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(401).json({
      error: 'Please check that your Gemini API key is configured in Settings > Secrets.',
    });
    return;
  }

  const quota = enforceDailyFreeTier(req, res);
  if (!quota) return;
  const { accountId, deviceKey, fingerprintKey } = quota;

  try {
    const interaction = await ai.interactions.create({
      model: MODEL,
      input: prompt,
      system_instruction:
        'Respond naturally, helpfully, and concisely in plain English to the user request. Keep the reply easy to read (under 200 words) so a beginner can immediately see the benefit of their well-crafted prompt.',
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    res.json({
      reply: interaction.output_text?.trim() || 'No reply text was generated.',
      usage: getUsageInfo(accountId, deviceKey, fingerprintKey),
    });
  } catch (err) {
    refundFreeUse(accountId, deviceKey, fingerprintKey);
    console.error('Error in /api/preview-ai-reply:', err);
    if (maybeTripQuotaPause(err)) {
      const pause = getPauseState();
      res.status(503).json({ error: pause.message, paused: true, pauseReason: pause.reason, usage: getUsageInfo(accountId, deviceKey, fingerprintKey) });
      return;
    }
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message, usage: getUsageInfo(accountId, deviceKey, fingerprintKey) });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'That action is not available.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Something went wrong. Please try again.' });
    }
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
      app.get(/^(?!\/api\/).*/, (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PlainAsk server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
