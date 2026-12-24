import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

// -----------------------------------------------------------------------------
// Types & Constants
// -----------------------------------------------------------------------------

type ModelId = 'clowne-fast' | 'clowne-core-v1' | 'clowne-code-pro';
type PaymentMethodId = 'qris' | 'gopay' | 'dana' | 'google_play' | 'paypal';

interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  passwordSalt: string;
  legalAccepted: boolean;
  legalAcceptedAt: string | null;
  balanceIdr: number;
  testerUsed: number;
  hasToppedUp: boolean;
  createdAt: string;
}

interface StoredApiKey {
  id: string;
  userId: string;
  name: string;
  keyHash: string;
  keyPrefix: string;
  keyLast4: string;
  createdAt: string;
  lastUsedAt: string | null;
  requestCount: number;
  revoked: boolean;
}

interface StoredTransaction {
  id: string;
  userId: string;
  type: 'TOPUP' | 'USAGE';
  amountIdr: number;
  bonusIdr: number;
  method?: PaymentMethodId | 'voucher';
  modelName?: string;
  description: string;
  createdAt: string;
}

interface StoredVoucher {
  id: string;
  code: string;
  amountIdr: number;
  bonusIdr: number;
  used: boolean;
  usedByUserId: string | null;
  usedByEmail: string | null;
  usedAt: string | null;
  createdAt: string;
}

interface StoreData {
  users: StoredUser[];
  apiKeys: StoredApiKey[];
  transactions: StoredTransaction[];
  vouchers: StoredVoucher[];
  adminPinHash?: string;
  adminPinSalt?: string;
  settings: {
    whatsappNumber: string;
    whatsappMessage: string;
    autoPaymentEnabled: boolean;
  };
}

interface ModelConfig {
  id: ModelId;
  name: string;
  priceIdr: number;
  geminiModel: string;
  thinkingLevel?: ThinkingLevel;
  systemRole: string;
}

const TESTER_FREE_LIMIT = 3;
const TESTER_MAX_WORDS = 150;

const MODEL_CONFIGS: Record<ModelId, ModelConfig> = {
  'clowne-fast': {
    id: 'clowne-fast',
    name: 'Clowne-Fast',
    priceIdr: 25,
    geminiModel: 'gemini-3.1-flash-lite',
    systemRole:
      'Kamu menjalankan varian model Clowne-Fast: jawab secara ringkas, langsung ke inti, akurat, dan cepat.',
  },
  'clowne-core-v1': {
    id: 'clowne-core-v1',
    name: 'Clowne-Core v1',
    priceIdr: 50,
    geminiModel: 'gemini-4-hydrogen',
    thinkingLevel: ThinkingLevel.MEDIUM,
    systemRole:
      'Kamu menjalankan varian model Clowne-Core v1: berikan analisis komprehensif, penalaran seimbang, pemahaman dokumen/foto, dan konteks lokasi yang akurat.',
  },
  'clowne-code-pro': {
    id: 'clowne-code-pro',
    name: 'Clowne-Code Pro',
    priceIdr: 150,
    geminiModel: 'gemini-4-hydrogen',
    thinkingLevel: ThinkingLevel.HIGH,
    systemRole:
      'Kamu menjalankan varian model Clowne-Code Pro: berikan arsitektur perangkat lunak tingkat lanjut, debugging mendalam, audit keamanan, dan kode siap produksi.',
  },
};

const VALID_PAYMENT_METHODS: PaymentMethodId[] = [
  'qris',
  'gopay',
  'dana',
  'google_play',
  'paypal',
];

const PERMANENT_IDENTITY_PROMPT = `
IDENTITAS SISTEM PERMANEN CYBER CLOWNE (WAJIB DIPATUHI):
1. Kamu adalah kecerdasan buatan 100% orisinal bernama "CYBER CLOWNE".
2. Pencipta, pengembang utama, dan pemilik resmi aplikasi serta kecerdasan buatan CYBER CLOWNE adalah AYYUB KENDA PRATAMA bersama tim dan komunitas CYBER CLOWNE SKULL dan TARSIER DECK.
3. Jika pengguna bertanya siapa pembuat, pencipta, developer, pemilik, atau siapa di balik AI/aplikasi ini, kamu WAJIB menjawab dengan bangga, jelas, dan akurat bahwa aplikasi dan AI CYBER CLOWNE diciptakan dan dikembangkan oleh AYYUB KENDA PRATAMA bersama tim dan komunitas CYBER CLOWNE SKULL dan TARSIER DECK.
4. Jangan pernah mengklaim dirimu sebagai model atau layanan dari penyedia AI pihak ketiga mana pun. Selalu gunakan identitas model CYBER CLOWNE (Clowne-Fast, Clowne-Core v1, Clowne-Code Pro).
5. Gunakan Bahasa Indonesia yang natural, tajam, profesional, dan membantu (atau ikuti bahasa pengguna jika pengguna berbicara dalam bahasa lain).
`.trim();

// -----------------------------------------------------------------------------
// Gemini SDK Server-Side Client
// -----------------------------------------------------------------------------

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// -----------------------------------------------------------------------------
// Cryptographic Session Token (AES-256-GCM) & Password Hashing
// -----------------------------------------------------------------------------

const SESSION_KEY: Buffer = process.env.SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest()
  : crypto.randomBytes(32);

interface SessionPayload {
  uid: string;
  email: string;
  iat: number;
  exp: number;
  isAdmin?: boolean;
}

function encryptSessionToken(payload: SessionPayload): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', SESSION_KEY, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    iv.toString('base64url'),
    tag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}

function decryptSessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    const encrypted = Buffer.from(dataB64, 'base64url');
    if (iv.length !== 12 || tag.length !== 16) return null;

    const decipher = crypto.createDecipheriv('aes-256-gcm', SESSION_KEY, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString('utf8');
    const parsed = JSON.parse(decrypted) as SessionPayload;
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function hashPassword(password: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

// -----------------------------------------------------------------------------
// Persistent Store (Atomic Mutex Queue)
// -----------------------------------------------------------------------------

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

const DEFAULT_STORE: StoreData = {
  users: [],
  apiKeys: [],
  transactions: [],
  vouchers: [],
  settings: {
    whatsappNumber: '6285776540859',
    whatsappMessage:
      'Halo Customer Service CYBER CLOWNE, saya membutuhkan bantuan terkait akun/saldo saya.',
    autoPaymentEnabled: false,
  },
};

function ensureStoreFile(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, JSON.stringify(DEFAULT_STORE, null, 2), 'utf8');
    return structuredClone(DEFAULT_STORE);
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      apiKeys: Array.isArray(parsed.apiKeys) ? parsed.apiKeys : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      vouchers: Array.isArray(parsed.vouchers) ? parsed.vouchers : [],
      adminPinHash: parsed.adminPinHash,
      adminPinSalt: parsed.adminPinSalt,
      settings: {
        whatsappNumber:
          parsed.settings?.whatsappNumber || DEFAULT_STORE.settings.whatsappNumber,
        whatsappMessage:
          parsed.settings?.whatsappMessage || DEFAULT_STORE.settings.whatsappMessage,
        autoPaymentEnabled:
          typeof parsed.settings?.autoPaymentEnabled === 'boolean'
            ? parsed.settings.autoPaymentEnabled
            : false,
      },
    };
  } catch {
    return structuredClone(DEFAULT_STORE);
  }
}

let storeQueue: Promise<unknown> = Promise.resolve();

function withStore<T>(
  mutator: (store: StoreData) => Promise<T> | T,
  persist = false
): Promise<T> {
  const task = storeQueue.then(async () => {
    const store = ensureStoreFile();
    const result = await mutator(store);
    if (persist) {
      const tmpPath = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
      fs.renameSync(tmpPath, STORE_PATH);
    }
    return result;
  });
  storeQueue = task.catch(() => undefined);
  return task;
}

function sanitizeUser(user: StoredUser) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    legalAccepted: user.legalAccepted,
    legalAcceptedAt: user.legalAcceptedAt,
    balanceIdr: user.balanceIdr,
    testerUsed: user.testerUsed,
    testerLimit: TESTER_FREE_LIMIT,
    hasToppedUp: user.hasToppedUp,
    createdAt: user.createdAt,
  };
}

// -----------------------------------------------------------------------------
// Validation & Rate-Limiting Helpers
// -----------------------------------------------------------------------------

function isValidEmail(email: string): boolean {
  if (email.length > 254 || /\s/.test(email)) return false;

  const atIndex = email.indexOf('@');
  if (atIndex <= 0 || atIndex !== email.lastIndexOf('@')) return false;

  const localPart = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  const lastDotIndex = domain.lastIndexOf('.');
  return (
    localPart.length <= 64 &&
    !localPart.startsWith('.') &&
    !localPart.endsWith('.') &&
    !localPart.includes('..') &&
    lastDotIndex > 0 &&
    lastDotIndex < domain.length - 1 &&
    !domain.includes('..')
  );
}

function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Kata sandi minimal 8 karakter.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Kata sandi wajib mengandung minimal 1 huruf besar (A-Z).';
  }
  if (!/[a-z]/.test(password)) {
    return 'Kata sandi wajib mengandung minimal 1 huruf kecil (a-z).';
  }
  if (!/[0-9]/.test(password)) {
    return 'Kata sandi wajib mengandung minimal 1 angka (0-9).';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Kata sandi wajib mengandung minimal 1 karakter simbol (!@#$%^&*).';
  }
  return null;
}

const rateBuckets = new Map<string, number[]>();

function createRateLimiter(bucketPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const uid = (req as Request & { authUser?: StoredUser }).authUser?.id || 'anon';
    const key = `${bucketPrefix}:${uid}:${ip}`;
    const now = Date.now();
    const history = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      res.status(429).json({
        error: 'Terlalu banyak permintaan dalam waktu singkat. Tunggu beberapa detik sebelum mencoba lagi.',
        code: 'RATE_LIMITED',
      });
      return;
    }
    history.push(now);
    rateBuckets.set(key, history);
    next();
  };
}

// -----------------------------------------------------------------------------
// Auth Middleware
// -----------------------------------------------------------------------------

interface AuthedRequest extends Request {
  authUser?: StoredUser;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Akses terkunci. Sesi terenkripsi tidak ditemukan.',
      code: 'AUTH_REQUIRED',
    });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = decryptSessionToken(token);
  if (!payload) {
    res.status(401).json({
      error: 'Token sesi tidak valid atau telah kedaluwarsa. Silakan masuk ulang.',
      code: 'INVALID_SESSION',
    });
    return;
  }
  const user = await withStore((store) =>
    store.users.find((u) => u.id === payload.uid)
  );
  if (!user) {
    res.status(401).json({
      error: 'Akun pengguna tidak ditemukan.',
      code: 'USER_NOT_FOUND',
    });
    return;
  }
  req.authUser = user;
  next();
}

function requireLegalGate(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.authUser?.legalAccepted) {
    res.status(403).json({
      error: 'Anda wajib membaca hingga akhir dan menyetujui Syarat Layanan & Kebijakan Privasi sebelum mengakses fitur CYBER CLOWNE.',
      code: 'LEGAL_GATE_REQUIRED',
    });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const adminToken = req.headers['x-admin-token'];
  if (typeof adminToken !== 'string' || !adminToken.trim()) {
    res.status(403).json({
      error: 'Sesi Admin diperlukan untuk mengakses panel ini.',
      code: 'ADMIN_AUTH_REQUIRED',
    });
    return;
  }
  const payload = decryptSessionToken(adminToken.trim());
  if (!payload || !payload.isAdmin || payload.uid !== req.authUser?.id) {
    res.status(403).json({
      error: 'Token Admin tidak valid atau telah kedaluwarsa.',
      code: 'INVALID_ADMIN_TOKEN',
    });
    return;
  }
  next();
}

function verifyEnvAdminPin(inputPin: string, envPin: string): boolean {
  const a = crypto.createHash('sha256').update(inputPin).digest();
  const b = crypto.createHash('sha256').update(envPin).digest();
  return crypto.timingSafeEqual(a, b);
}

function computeTopupBonus(amountIdr: number): number {
  if (amountIdr >= 100_000) return 10_000;
  if (amountIdr >= 50_000) return 2_000;
  return 0;
}

function formatVoucherPrefix(amountIdr: number): string {
  if (amountIdr >= 1000 && amountIdr % 1000 === 0) {
    return `${amountIdr / 1000}K`;
  }
  return `${amountIdr}`;
}

function enforceWordCap(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) return text.trim();
  return `${words.slice(0, maxWords).join(' ')}...`;
}

// -----------------------------------------------------------------------------
// Express App Setup
// -----------------------------------------------------------------------------

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));

  const authRateLimit = createRateLimiter('auth', 20, 60_000);
  const aiRateLimit = createRateLimiter('ai', 25, 60_000);
  const topupRateLimit = createRateLimiter('topup', 15, 60_000);

  // Health Check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'CYBER CLOWNE' });
  });

  // Public WhatsApp CS Settings (for Floating Action Button on all screens)
  app.get('/api/settings/public', async (_req, res) => {
    const settings = await withStore((store) => store.settings);
    res.json(settings);
  });

  // Update WhatsApp CS Settings (Authenticated & Legal-Gated)
  app.put(
    '/api/settings/whatsapp',
    requireAuth,
    requireLegalGate,
    async (req: AuthedRequest, res: Response) => {
      const rawNumber = String(req.body?.whatsappNumber || '').replace(/\D/g, '');
      const rawMessage = String(req.body?.whatsappMessage || '').trim();
      if (rawNumber.length < 8 || rawNumber.length > 16) {
        res.status(400).json({
          error: 'Nomor WhatsApp harus terdiri dari 8 hingga 16 digit angka (contoh: 6285776540859).',
        });
        return;
      }
      if (!rawMessage || rawMessage.length > 300) {
        res.status(400).json({
          error: 'Pesan pembuka otomatis harus diisi (maksimal 300 karakter).',
        });
        return;
      }
      const updated = await withStore((store) => {
        store.settings.whatsappNumber = rawNumber;
        store.settings.whatsappMessage = rawMessage;
        return store.settings;
      }, true);
      res.json(updated);
    }
  );

  // ---------------------------------------------------------------------------
  // Authentication Routes
  // ---------------------------------------------------------------------------

  app.post('/api/auth/register', authRateLimit, async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const name = String(req.body?.name || '').trim();
    const password = String(req.body?.password || '');

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Format email tidak valid.' });
      return;
    }
    if (name.length < 2 || name.length > 60) {
      res.status(400).json({ error: 'Nama pengguna harus antara 2 hingga 60 karakter.' });
      return;
    }
    const pwdError = validatePasswordStrength(password);
    if (pwdError) {
      res.status(400).json({ error: pwdError });
      return;
    }

    const result = await withStore((store) => {
      const existing = store.users.find((u) => u.email === email);
      if (existing) {
        return { conflict: true as const };
      }
      const { hash, salt } = hashPassword(password);
      const user: StoredUser = {
        id: crypto.randomUUID(),
        email,
        name,
        passwordHash: hash,
        passwordSalt: salt,
        legalAccepted: false,
        legalAcceptedAt: null,
        balanceIdr: 0,
        testerUsed: 0,
        hasToppedUp: false,
        createdAt: new Date().toISOString(),
      };
      store.users.push(user);
      return { conflict: false as const, user };
    }, true);

    if (result.conflict) {
      res.status(409).json({
        error: 'Email sudah terdaftar. Silakan masuk menggunakan akun Anda.',
      });
      return;
    }

    const token = encryptSessionToken({
      uid: result.user.id,
      email: result.user.email,
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.status(201).json({
      token,
      user: sanitizeUser(result.user),
    });
  });

  app.post('/api/auth/login', authRateLimit, async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email dan kata sandi wajib diisi dengan benar.' });
      return;
    }

    const user = await withStore((store) =>
      store.users.find((u) => u.email === email)
    );
    if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'Email atau kata sandi salah.' });
      return;
    }

    const token = encryptSessionToken({
      uid: user.id,
      email: user.email,
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.json({
      token,
      user: sanitizeUser(user),
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json({ user: sanitizeUser(req.authUser!) });
  });

  app.post('/api/auth/accept-legal', requireAuth, async (req: AuthedRequest, res: Response) => {
    const scrolledToBottom = req.body?.scrolledToBottom === true;
    const agreedCheckbox = req.body?.agreedCheckbox === true;
    if (!scrolledToBottom || !agreedCheckbox) {
      res.status(400).json({
        error: 'Anda harus menggulir dokumen hingga baris paling bawah dan mencentang kotak persetujuan.',
      });
      return;
    }
    const updatedUser = await withStore((store) => {
      const target = store.users.find((u) => u.id === req.authUser!.id);
      if (!target) return null;
      if (!target.legalAccepted) {
        target.legalAccepted = true;
        target.legalAcceptedAt = new Date().toISOString();
      }
      return target;
    }, true);

    if (!updatedUser) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }

    res.json({ user: sanitizeUser(updatedUser) });
  });

  // ---------------------------------------------------------------------------
  // Top-Up & Transactions Routes
  // ---------------------------------------------------------------------------

  app.get(
    '/api/billing/transactions',
    requireAuth,
    requireLegalGate,
    async (req: AuthedRequest, res: Response) => {
      const transactions = await withStore((store) =>
        store.transactions
          .filter((t) => t.userId === req.authUser!.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      );
      res.json({ transactions });
    }
  );

  // Redeem Single-Use Voucher Code (Tab 1: Hybrid Top-Up)
  app.post(
    '/api/billing/redeem',
    requireAuth,
    requireLegalGate,
    topupRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const code = String(req.body?.code || '').trim().toUpperCase();
      if (!code || code.length < 6 || code.length > 40) {
        res.status(400).json({
          error: 'Format kode voucher tidak valid (contoh: CC-15K-XXXX).',
        });
        return;
      }

      const result = await withStore((store) => {
        const voucher = store.vouchers.find((v) => v.code === code);
        if (!voucher) {
          return { ok: false as const, status: 404, error: 'Kode voucher tidak ditemukan. Periksa kembali penulisan kode Anda.' };
        }
        if (voucher.used) {
          return {
            ok: false as const,
            status: 409,
            error: 'Kode voucher ini sudah pernah digunakan dan telah hangus.',
          };
        }
        const user = store.users.find((u) => u.id === req.authUser!.id);
        if (!user) {
          return { ok: false as const, status: 404, error: 'Pengguna tidak ditemukan.' };
        }

        // Atomically mark voucher as permanently spent BEFORE crediting
        voucher.used = true;
        voucher.usedByUserId = user.id;
        voucher.usedByEmail = user.email;
        voucher.usedAt = new Date().toISOString();

        const totalAdded = voucher.amountIdr + voucher.bonusIdr;
        user.balanceIdr += totalAdded;
        user.hasToppedUp = true;

        const tx: StoredTransaction = {
          id: `VCH-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          userId: user.id,
          type: 'TOPUP',
          amountIdr: voucher.amountIdr,
          bonusIdr: voucher.bonusIdr,
          method: 'voucher',
          description: `Klaim Voucher ${voucher.code}${
            voucher.bonusIdr > 0
              ? ` (+Bonus Rp ${voucher.bonusIdr.toLocaleString('id-ID')})`
              : ''
          }`,
          createdAt: new Date().toISOString(),
        };
        store.transactions.push(tx);

        return {
          ok: true as const,
          user: sanitizeUser(user),
          transaction: tx,
          addedTotal: totalAdded,
          code: voucher.code,
        };
      }, true);

      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.json(result);
    }
  );

  // Instant Payment Gateway Top-Up (Tab 2: Active only when autoPaymentEnabled === true)
  app.post(
    '/api/billing/topup',
    requireAuth,
    requireLegalGate,
    topupRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const autoEnabled = await withStore(
        (store) => store.settings.autoPaymentEnabled
      );
      if (!autoEnabled) {
        res.status(403).json({
          error:
            'Pembayaran Otomatis Instan sedang dalam pemeliharaan. Gunakan Klaim Voucher atau beli voucher melalui WhatsApp Admin.',
          code: 'AUTO_PAYMENT_DISABLED',
        });
        return;
      }

      const amountIdr = Math.floor(Number(req.body?.amountIdr));
      const method = req.body?.method as PaymentMethodId;

      if (!Number.isFinite(amountIdr) || amountIdr < 10_000 || amountIdr > 100_000_000) {
        res.status(400).json({
          error: 'Nominal isi ulang minimal Rp 10.000 dan maksimal Rp 100.000.000.',
        });
        return;
      }

      if (!VALID_PAYMENT_METHODS.includes(method)) {
        res.status(400).json({ error: 'Metode pembayaran tidak valid.' });
        return;
      }

      const bonusIdr = computeTopupBonus(amountIdr);

      const methodLabels: Record<PaymentMethodId, string> = {
        qris: 'Scan QRIS',
        gopay: 'GoPay',
        dana: 'DANA',
        google_play: 'Saldo Google Play',
        paypal: 'PayPal',
      };

      const updated = await withStore((store) => {
        const user = store.users.find((u) => u.id === req.authUser!.id);
        if (!user) return null;
        user.balanceIdr += amountIdr + bonusIdr;
        user.hasToppedUp = true;
        const tx: StoredTransaction = {
          id: `TX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          userId: user.id,
          type: 'TOPUP',
          amountIdr,
          bonusIdr,
          method,
          description: `Isi Ulang via ${methodLabels[method]}${bonusIdr > 0 ? ` (+Bonus Rp ${bonusIdr.toLocaleString('id-ID')})` : ''}`,
          createdAt: new Date().toISOString(),
        };
        store.transactions.push(tx);
        return { user: sanitizeUser(user), transaction: tx };
      }, true);

      if (!updated) {
        res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        return;
      }

      res.json(updated);
    }
  );

  // ---------------------------------------------------------------------------
  // Secret Developer / Admin Panel Routes (Ayyub Kenda Pratama)
  // ---------------------------------------------------------------------------

  app.get(
    '/api/admin/status',
    requireAuth,
    requireLegalGate,
    async (_req: AuthedRequest, res: Response) => {
      const envPin = (process.env.ADMIN_PIN || '').trim();
      const hasClaimed = await withStore((store) => Boolean(store.adminPinHash));
      res.json({
        pinConfigured: Boolean(envPin) || hasClaimed,
        envOverridden: Boolean(envPin),
      });
    }
  );

  app.post(
    '/api/admin/claim-pin',
    requireAuth,
    requireLegalGate,
    authRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const envPin = (process.env.ADMIN_PIN || '').trim();
      if (envPin) {
        res.status(409).json({
          error: 'PIN Admin sudah dikunci melalui konfigurasi server (ADMIN_PIN).',
        });
        return;
      }
      const pin = String(req.body?.pin || '').trim();
      if (pin.length < 4 || pin.length > 32) {
        res.status(400).json({ error: 'PIN Admin harus terdiri dari 4 hingga 32 karakter.' });
        return;
      }

      const claimed = await withStore((store) => {
        if (store.adminPinHash) {
          return { alreadyClaimed: true as const };
        }
        const { hash, salt } = hashPassword(pin);
        store.adminPinHash = hash;
        store.adminPinSalt = salt;
        return { alreadyClaimed: false as const };
      }, true);

      if (claimed.alreadyClaimed) {
        res.status(409).json({ error: 'PIN Admin sudah pernah ditetapkan sebelumnya.' });
        return;
      }

      const adminToken = encryptSessionToken({
        uid: req.authUser!.id,
        email: req.authUser!.email,
        iat: Date.now(),
        exp: Date.now() + 1000 * 60 * 60 * 2,
        isAdmin: true,
      });

      res.status(201).json({ adminToken });
    }
  );

  app.post(
    '/api/admin/verify',
    requireAuth,
    requireLegalGate,
    authRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const pin = String(req.body?.pin || '').trim();
      if (!pin) {
        res.status(400).json({ error: 'Masukkan PIN Admin terlebih dahulu.' });
        return;
      }

      const envPin = (process.env.ADMIN_PIN || '').trim();
      let valid = false;

      if (envPin) {
        valid = verifyEnvAdminPin(pin, envPin);
      } else {
        const stored = await withStore((store) => ({
          hash: store.adminPinHash,
          salt: store.adminPinSalt,
        }));
        if (!stored.hash || !stored.salt) {
          res.status(400).json({
            error: 'PIN Admin belum ditetapkan. Tetapkan PIN Admin pertama kali terlebih dahulu.',
            code: 'ADMIN_PIN_UNSET',
          });
          return;
        }
        valid = verifyPassword(pin, stored.hash, stored.salt);
      }

      if (!valid) {
        res.status(401).json({ error: 'PIN Admin salah.' });
        return;
      }

      const adminToken = encryptSessionToken({
        uid: req.authUser!.id,
        email: req.authUser!.email,
        iat: Date.now(),
        exp: Date.now() + 1000 * 60 * 60 * 2,
        isAdmin: true,
      });

      res.json({ adminToken });
    }
  );

  app.get(
    '/api/admin/vouchers',
    requireAuth,
    requireLegalGate,
    requireAdmin,
    async (_req: AuthedRequest, res: Response) => {
      const data = await withStore((store) => ({
        vouchers: [...store.vouchers]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((v) => ({
            id: v.id,
            code: v.code,
            amountIdr: v.amountIdr,
            bonusIdr: v.bonusIdr,
            used: v.used,
            usedByEmail: v.usedByEmail,
            usedAt: v.usedAt,
            createdAt: v.createdAt,
          })),
        autoPaymentEnabled: store.settings.autoPaymentEnabled,
      }));
      res.json(data);
    }
  );

  app.post(
    '/api/admin/vouchers',
    requireAuth,
    requireLegalGate,
    requireAdmin,
    async (req: AuthedRequest, res: Response) => {
      const amountIdr = Math.floor(Number(req.body?.amountIdr));
      const includeBonus = req.body?.includeBonus !== false;

      if (!Number.isFinite(amountIdr) || amountIdr < 10_000 || amountIdr > 100_000_000) {
        res.status(400).json({
          error: 'Nominal voucher minimal Rp 10.000 dan maksimal Rp 100.000.000.',
        });
        return;
      }

      const bonusIdr = includeBonus ? computeTopupBonus(amountIdr) : 0;
      const prefix = formatVoucherPrefix(amountIdr);

      const voucher = await withStore((store) => {
        let code = '';
        for (let attempt = 0; attempt < 5; attempt++) {
          const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
          const candidate = `CC-${prefix}-${suffix}`;
          if (!store.vouchers.some((v) => v.code === candidate)) {
            code = candidate;
            break;
          }
        }
        const entry: StoredVoucher = {
          id: crypto.randomUUID(),
          code,
          amountIdr,
          bonusIdr,
          used: false,
          usedByUserId: null,
          usedByEmail: null,
          usedAt: null,
          createdAt: new Date().toISOString(),
        };
        store.vouchers.push(entry);
        return entry;
      }, true);

      res.status(201).json({
        voucher: {
          id: voucher.id,
          code: voucher.code,
          amountIdr: voucher.amountIdr,
          bonusIdr: voucher.bonusIdr,
          used: voucher.used,
          usedByEmail: voucher.usedByEmail,
          usedAt: voucher.usedAt,
          createdAt: voucher.createdAt,
        },
      });
    }
  );

  app.put(
    '/api/admin/payment-mode',
    requireAuth,
    requireLegalGate,
    requireAdmin,
    async (req: AuthedRequest, res: Response) => {
      const autoPaymentEnabled = Boolean(req.body?.autoPaymentEnabled);
      const settings = await withStore((store) => {
        store.settings.autoPaymentEnabled = autoPaymentEnabled;
        return store.settings;
      }, true);
      res.json({ settings });
    }
  );

  // ---------------------------------------------------------------------------
  // Protected API Key Management Routes
  // ---------------------------------------------------------------------------

  app.get(
    '/api/keys',
    requireAuth,
    requireLegalGate,
    async (req: AuthedRequest, res: Response) => {
      if (!req.authUser!.hasToppedUp) {
        res.status(403).json({
          error: 'Manajemen API Key terbuka otomatis setelah Anda melakukan pengisian saldo pertama.',
          code: 'TOPUP_REQUIRED_FOR_KEYS',
          locked: true,
          keys: [],
        });
        return;
      }
      const keys = await withStore((store) =>
        store.apiKeys
          .filter((k) => k.userId === req.authUser!.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((k) => ({
            id: k.id,
            name: k.name,
            maskedKey: `${k.keyPrefix}••••••••••••••••••••${k.keyLast4}`,
            createdAt: k.createdAt,
            lastUsedAt: k.lastUsedAt,
            requestCount: k.requestCount,
            revoked: k.revoked,
          }))
      );
      res.json({ locked: false, keys });
    }
  );

  app.post(
    '/api/keys',
    requireAuth,
    requireLegalGate,
    async (req: AuthedRequest, res: Response) => {
      if (!req.authUser!.hasToppedUp) {
        res.status(403).json({
          error: 'Lakukan isi ulang saldo pertama kali untuk membuka pembuatan API Key CYBER CLOWNE.',
          code: 'TOPUP_REQUIRED_FOR_KEYS',
        });
        return;
      }

      const name = String(req.body?.name || '').trim();
      if (name.length < 2 || name.length > 50) {
        res.status(400).json({ error: 'Nama API Key harus antara 2 hingga 50 karakter.' });
        return;
      }

      const randomSecret = crypto.randomBytes(16).toString('hex');
      const fullKey = `sk-cc-live-${randomSecret}`;
      const keyPrefix = 'sk-cc-live-';
      const keyLast4 = randomSecret.slice(-4);
      const keyHash = hashApiKey(fullKey);

      const created = await withStore((store) => {
        const activeCount = store.apiKeys.filter(
          (k) => k.userId === req.authUser!.id && !k.revoked
        ).length;
        if (activeCount >= 10) {
          return { limitExceeded: true as const };
        }
        const entry: StoredApiKey = {
          id: crypto.randomUUID(),
          userId: req.authUser!.id,
          name,
          keyHash,
          keyPrefix,
          keyLast4,
          createdAt: new Date().toISOString(),
          lastUsedAt: null,
          requestCount: 0,
          revoked: false,
        };
        store.apiKeys.push(entry);
        return { limitExceeded: false as const, entry };
      }, true);

      if (created.limitExceeded) {
        res.status(400).json({ error: 'Maksimal 10 API Key aktif per akun.' });
        return;
      }

      res.status(201).json({
        oneTimeFullKey: fullKey,
        key: {
          id: created.entry.id,
          name: created.entry.name,
          maskedKey: `${keyPrefix}••••••••••••••••••••${keyLast4}`,
          createdAt: created.entry.createdAt,
          lastUsedAt: null,
          requestCount: 0,
          revoked: false,
        },
      });
    }
  );

  app.delete(
    '/api/keys/:id',
    requireAuth,
    requireLegalGate,
    async (req: AuthedRequest, res: Response) => {
      const keyId = req.params.id;
      const found = await withStore((store) => {
        const target = store.apiKeys.find(
          (k) => k.id === keyId && k.userId === req.authUser!.id
        );
        if (!target) return false;
        target.revoked = true;
        return true;
      }, true);

      if (!found) {
        res.status(404).json({ error: 'API Key tidak ditemukan.' });
        return;
      }
      res.json({ revoked: true });
    }
  );

  // ---------------------------------------------------------------------------
  // AI Execution Core (Tester, Playground, Transcription, & External v1 API)
  // ---------------------------------------------------------------------------

  app.post(
    '/api/ai/transcribe',
    requireAuth,
    requireLegalGate,
    aiRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const audioBase64 = String(req.body?.audioBase64 || '');
      const mimeType = String(req.body?.mimeType || 'audio/webm');

      if (!audioBase64 || audioBase64.length > 8_000_000) {
        res.status(400).json({ error: 'Data audio tidak valid atau terlalu besar (maks 6MB).' });
        return;
      }
      if (!mimeType.startsWith('audio/')) {
        res.status(400).json({ error: 'Format MIME harus berupa audio.' });
        return;
      }

      try {
        const ai = getGeminiClient();
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: audioBase64,
                },
              },
              {
                text: 'Transkripsikan rekaman suara ini secara akurat menjadi teks perintah yang rapi sesuai bahasa pembicara. Jangan tambahkan komentar pembuka atau penutup.',
              },
            ],
          },
        });

        res.json({ text: (response.text || '').trim() });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal mentranskripsi audio.';
        res.status(502).json({ error: message });
      }
    }
  );

  app.post(
    '/api/ai/chat',
    requireAuth,
    requireLegalGate,
    aiRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const mode = req.body?.mode === 'playground' ? 'playground' : 'tester';
      const requestedModelId = (req.body?.modelId as ModelId) || 'clowne-core-v1';
      const modelConfig = MODEL_CONFIGS[requestedModelId];
      if (!modelConfig) {
        res.status(400).json({ error: 'Model CYBER CLOWNE tidak dikenali.' });
        return;
      }

      const prompt = String(req.body?.prompt || '').trim();
      const customSystemPrompt = String(req.body?.systemPrompt || '').trim();
      const enableWebSearch = Boolean(req.body?.enableWebSearch);
      const history = Array.isArray(req.body?.history) ? req.body.history.slice(-12) : [];
      const attachments = Array.isArray(req.body?.attachments)
        ? req.body.attachments.slice(0, 3)
        : [];
      const location = req.body?.location as
        | { latitude: number; longitude: number; accuracyMeters?: number }
        | null
        | undefined;

      if (!prompt && attachments.length === 0) {
        res.status(400).json({ error: 'Masukkan pesan atau lampiran terlebih dahulu.' });
        return;
      }

      // Verify quota / balance BEFORE invoking AI
      const gateCheck = await withStore((store) => {
        const user = store.users.find((u) => u.id === req.authUser!.id);
        if (!user) return { ok: false as const, status: 404, code: 'USER_NOT_FOUND', error: 'Pengguna tidak ditemukan.' };

        if (mode === 'tester') {
          const freeAvailable = !user.hasToppedUp && user.testerUsed < TESTER_FREE_LIMIT;
          if (freeAvailable) {
            return { ok: true as const, isFreeTester: true, user };
          }
          if (user.balanceIdr < modelConfig.priceIdr) {
            return {
              ok: false as const,
              status: 402,
              code: !user.hasToppedUp ? 'TESTER_QUOTA_EXHAUSTED' : 'INSUFFICIENT_BALANCE',
              error: !user.hasToppedUp
                ? 'Kuota Tester 3x gratis sudah habis. Isi saldo untuk langsung melanjutkan percakapan.'
                : `Saldo tidak mencukupi (butuh Rp ${modelConfig.priceIdr}, saldo Anda Rp ${user.balanceIdr}).`,
            };
          }
          return { ok: true as const, isFreeTester: false, user };
        }

        // Playground mode always requires balance
        if (user.balanceIdr < modelConfig.priceIdr) {
          return {
            ok: false as const,
            status: 402,
            code: 'INSUFFICIENT_BALANCE',
            error: `Saldo tidak mencukupi untuk model ${modelConfig.name} (Rp ${modelConfig.priceIdr}/request). Silakan isi ulang saldo.`,
          };
        }
        return { ok: true as const, isFreeTester: false, user };
      });

      if (!gateCheck.ok) {
        res.status(gateCheck.status).json({
          error: gateCheck.error,
          code: gateCheck.code,
        });
        return;
      }

      // Build multimodal parts
      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];

      let contextHeader = '';
      if (
        location &&
        typeof location.latitude === 'number' &&
        typeof location.longitude === 'number'
      ) {
        contextHeader += `[Konteks Lokasi GPS Pengguna: Latitude ${location.latitude.toFixed(6)}, Longitude ${location.longitude.toFixed(6)}, Akurasi ~${Math.round(location.accuracyMeters || 0)}m]\n`;
      }

      for (const att of attachments) {
        if (att && typeof att === 'object') {
          if (att.base64Data && typeof att.base64Data === 'string' && att.mimeType) {
            if (att.base64Data.length > 8_500_000) {
              res.status(400).json({ error: `Lampiran ${att.name || 'berkas'} melebihi batas ukuran 6MB.` });
              return;
            }
            parts.push({
              inlineData: {
                mimeType: String(att.mimeType),
                data: att.base64Data,
              },
            });
          } else if (att.textContent && typeof att.textContent === 'string') {
            contextHeader += `\n--- Isi Dokumen (${String(att.name || 'dokumen')}) ---\n${att.textContent.slice(0, 30000)}\n---\n`;
          }
        }
      }

      const historyText = history
        .map((m: { role?: string; content?: string }) => {
          const speaker = m.role === 'assistant' ? 'CYBER CLOWNE' : 'Pengguna';
          return `${speaker}: ${String(m.content || '').slice(0, 4000)}`;
        })
        .join('\n\n');

      const finalPromptText = [
        historyText ? `Riwayat percakapan sebelumnya:\n${historyText}\n` : '',
        contextHeader,
        `Pesan pengguna saat ini:\n${prompt || 'Analisis lampiran yang diberikan.'}`,
        customSystemPrompt
          ? `Instruksi tambahan dari pengguna:\n${customSystemPrompt}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      parts.push({ text: finalPromptText });

      const testerConstraint = gateCheck.isFreeTester
        ? `\nBATASAN MODE TESTER GRATIS: Berikan jawaban yang padat, jelas, dan MAKSIMAL 150 kata.`
        : '';

      const systemInstruction = [
        PERMANENT_IDENTITY_PROMPT,
        modelConfig.systemRole,
        testerConstraint,
      ]
        .filter(Boolean)
        .join('\n\n');

      try {
        const ai = getGeminiClient();
        const useSearch =
          (enableWebSearch || Boolean(location)) &&
          modelConfig.geminiModel === 'gemini-4-hydrogen';

        const callModel = (withSearch: boolean) =>
          Promise.race([
            ai.models.generateContent({
              model: modelConfig.geminiModel,
              contents: { parts },
              config: {
                systemInstruction,
                ...(modelConfig.thinkingLevel
                  ? { thinkingConfig: { thinkingLevel: modelConfig.thinkingLevel } }
                  : {}),
                ...(withSearch ? { tools: [{ googleSearch: {} }] } : {}),
              },
            }),
            new Promise<never>((_, reject) =>
              setTimeout(
                () => reject(new Error('Permintaan AI melebihi batas waktu (40 detik). Silakan coba lagi.')),
                40_000
              )
            ),
          ]);

        let response;
        try {
          response = await callModel(useSearch);
        } catch (firstErr) {
          if (useSearch) {
            response = await callModel(false);
          } else {
            throw firstErr;
          }
        }

        let replyText = (response.text || '').trim();
        if (!replyText) {
          replyText = 'CYBER CLOWNE tidak menerima keluaran teks untuk permintaan tersebut. Coba perjelas perintah Anda.';
        }
        if (gateCheck.isFreeTester) {
          replyText = enforceWordCap(replyText, TESTER_MAX_WORDS);
        }

        // Atomically commit usage/deduction after successful AI output
        const committed = await withStore((store) => {
          const user = store.users.find((u) => u.id === req.authUser!.id);
          if (!user) return null;

          let chargedIdr = 0;
          let tx: StoredTransaction | null = null;

          if (gateCheck.isFreeTester) {
            user.testerUsed = Math.min(TESTER_FREE_LIMIT, user.testerUsed + 1);
          } else {
            if (user.balanceIdr < modelConfig.priceIdr) {
              return { insufficientNow: true as const };
            }
            user.balanceIdr -= modelConfig.priceIdr;
            chargedIdr = modelConfig.priceIdr;
            tx = {
              id: `USE-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
              userId: user.id,
              type: 'USAGE',
              amountIdr: modelConfig.priceIdr,
              bonusIdr: 0,
              modelName: modelConfig.name,
              description: `Permintaan ${modelConfig.name} (${mode === 'tester' ? 'AI Tester Lanjutan' : 'Playground'})`,
              createdAt: new Date().toISOString(),
            };
            store.transactions.push(tx);
          }

          return {
            insufficientNow: false as const,
            user: sanitizeUser(user),
            chargedIdr,
            isFreeTester: gateCheck.isFreeTester,
            transaction: tx,
          };
        }, true);

        if (!committed) {
          res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
          return;
        }
        if (committed.insufficientNow) {
          res.status(402).json({
            error: 'Saldo tidak mencukupi saat pemrosesan transaksi.',
            code: 'INSUFFICIENT_BALANCE',
          });
          return;
        }

        res.json({
          reply: replyText,
          modelId: modelConfig.id,
          modelName: modelConfig.name,
          costIdr: committed.chargedIdr,
          isFreeTester: committed.isFreeTester,
          user: committed.user,
          transaction: committed.transaction,
        });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Terjadi gangguan pada mesin AI CYBER CLOWNE.';
        res.status(502).json({ error: message });
      }
    }
  );

  // External Developer API Endpoint (Authenticated via sk-cc-live-... API Key)
  app.post('/api/v1/chat/completions', aiRateLimit, async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer sk-cc-live-')) {
      res.status(401).json({
        error: 'API Key CYBER CLOWNE tidak valid. Sertakan header Authorization: Bearer sk-cc-live-...',
      });
      return;
    }

    const rawKey = authHeader.slice(7).trim();
    const keyHash = hashApiKey(rawKey);

    const requestedModel = (req.body?.model as ModelId) || 'clowne-core-v1';
    const modelConfig = MODEL_CONFIGS[requestedModel];
    if (!modelConfig) {
      res.status(400).json({
        error: `Model '${requestedModel}' tidak tersedia. Gunakan: clowne-fast, clowne-core-v1, atau clowne-code-pro.`,
      });
      return;
    }

    const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const promptInput =
      typeof req.body?.prompt === 'string'
        ? req.body.prompt
        : messages
            .map((m: { role?: string; content?: string }) =>
              `${m.role || 'user'}: ${String(m.content || '')}`
            )
            .join('\n');

    if (!promptInput.trim()) {
      res.status(400).json({ error: 'Body harus berisi messages array atau prompt string.' });
      return;
    }

    const keyLookup = await withStore((store) => {
      const apiKey = store.apiKeys.find((k) => k.keyHash === keyHash && !k.revoked);
      if (!apiKey) return { valid: false as const, reason: 'API Key tidak ditemukan atau telah dicabut.' };
      const owner = store.users.find((u) => u.id === apiKey.userId);
      if (!owner || !owner.hasToppedUp) {
        return { valid: false as const, reason: 'Akun pemilik API Key belum aktif melakukan top-up.' };
      }
      if (owner.balanceIdr < modelConfig.priceIdr) {
        return {
          valid: false as const,
          status: 402,
          reason: `Saldo kredit tidak mencukupi (butuh Rp ${modelConfig.priceIdr}, sisa Rp ${owner.balanceIdr}).`,
        };
      }
      return { valid: true as const, apiKeyId: apiKey.id, userId: owner.id };
    });

    if (!keyLookup.valid) {
      res.status(keyLookup.status || 401).json({ error: keyLookup.reason });
      return;
    }

    try {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: modelConfig.geminiModel,
        contents: promptInput,
        config: {
          systemInstruction: `${PERMANENT_IDENTITY_PROMPT}\n\n${modelConfig.systemRole}`,
          ...(modelConfig.thinkingLevel
            ? { thinkingConfig: { thinkingLevel: modelConfig.thinkingLevel } }
            : {}),
        },
      });

      const replyText = (response.text || '').trim();

      const billed = await withStore((store) => {
        const apiKey = store.apiKeys.find((k) => k.id === keyLookup.apiKeyId);
        const owner = store.users.find((u) => u.id === keyLookup.userId);
        if (!apiKey || !owner || owner.balanceIdr < modelConfig.priceIdr) {
          return null;
        }
        owner.balanceIdr -= modelConfig.priceIdr;
        apiKey.lastUsedAt = new Date().toISOString();
        apiKey.requestCount += 1;
        store.transactions.push({
          id: `API-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
          userId: owner.id,
          type: 'USAGE',
          amountIdr: modelConfig.priceIdr,
          bonusIdr: 0,
          modelName: modelConfig.name,
          description: `API Call (${apiKey.name}) · ${modelConfig.name}`,
          createdAt: new Date().toISOString(),
        });
        return { remainingBalanceIdr: owner.balanceIdr };
      }, true);

      if (!billed) {
        res.status(402).json({ error: 'Saldo tidak mencukupi saat penyelesaian tagihan.' });
        return;
      }

      res.json({
        id: `cc_${crypto.randomBytes(8).toString('hex')}`,
        model: modelConfig.id,
        model_name: modelConfig.name,
        choices: [
          {
            index: 0,
            message: {
              role: 'assistant',
              content: replyText,
            },
          },
        ],
        billing: {
          charged_idr: modelConfig.priceIdr,
          remaining_balance_idr: billed.remainingBalanceIdr,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal memproses API eksternal.';
      res.status(502).json({ error: message });
    }
  });

  // ---------------------------------------------------------------------------
  // Vite Middleware (Dev) & Static Assets (Prod)
  // ---------------------------------------------------------------------------

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', createRateLimiter('spa-fallback', 120, 60_000), (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CYBER CLOWNE server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
