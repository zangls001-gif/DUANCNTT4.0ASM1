import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  analyzeNoteWithGemini,
  isGeminiConfigured,
  semanticMatchNotesWithGemini,
} from './server/geminiService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'noteflow-accounts.json');
if (!STORE_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid account store path');
}

const SESSION_COOKIE_NAME = 'noteflow_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RUNTIME_SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface StoredWorkspaceData {
  notes: unknown[];
  regions: string[];
  hashtagRules: Array<{ tag: string; region: string }>;
}

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
  data: StoredWorkspaceData;
}

interface AccountStore {
  users: StoredAccount[];
}

function readAccountStore(): AccountStore {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      return { users: [] };
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AccountStore>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
    };
  } catch {
    return { users: [] };
  }
}

function writeAccountStore(store: AccountStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = path.resolve(DATA_DIR, `noteflow-accounts.${process.pid}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp store path');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = hashPassword(password, salt);
  const a = Buffer.from(derived, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signSessionToken(uid: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid, exp: Date.now() + SESSION_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!decoded.uid || typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) {
      return null;
    }
    return decoded.uid;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function setSessionCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function hasValidCsrfCheck(req: Request): boolean {
  if (req.get('x-requested-with') === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.get('origin');
  const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  if (origin && expectedHost) {
    try {
      const originHost = new URL(origin).host;
      return originHost === expectedHost;
    } catch {
      return false;
    }
  }
  return false;
}

function getAuthenticatedAccount(req: Request): StoredAccount | null {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;
  const uid = verifySessionToken(rawToken);
  if (!uid) return null;
  const store = readAccountStore();
  return store.users.find((u) => u.id === uid) ?? null;
}

function sanitizeWorkspacePayload(raw: unknown): StoredWorkspaceData {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const notes = Array.isArray(obj.notes) ? obj.notes.slice(0, 500) : [];
  const regions = Array.isArray(obj.regions)
    ? Array.from(
        new Set(
          obj.regions
            .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
            .map((r) => r.trim().slice(0, 60))
        )
      ).slice(0, 60)
    : [];
  const hashtagRules = Array.isArray(obj.hashtagRules)
    ? obj.hashtagRules
        .filter(
          (r): r is { tag: string; region: string } =>
            Boolean(
              r &&
                typeof r === 'object' &&
                typeof (r as { tag?: unknown }).tag === 'string' &&
                typeof (r as { region?: unknown }).region === 'string'
            )
        )
        .map((r) => ({
          tag: r.tag.replace(/^#/, '').trim().slice(0, 40),
          region: r.region.trim().slice(0, 60),
        }))
        .filter((r) => r.tag && r.region)
        .slice(0, 100)
    : [];

  return { notes, regions, hashtagRules };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: isGeminiConfigured() });
  });

  app.get('/api/auth/me', (req, res) => {
    const account = getAuthenticatedAccount(req);
    if (!account) {
      res.json({ user: null });
      return;
    }
    res.json({
      user: {
        id: account.id,
        name: account.name,
        email: account.email,
        createdAt: account.createdAt,
      },
      data: account.data,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    if (!hasValidCsrfCheck(req)) {
      res.status(403).json({ error: 'Yêu cầu không hợp lệ.' });
      return;
    }
    const body = (req.body || {}) as {
      name?: unknown;
      email?: unknown;
      password?: unknown;
      initialData?: unknown;
    };
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên hiển thị.' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Mật khẩu phải dài từ 6 đến 128 ký tự.' });
      return;
    }

    const store = readAccountStore();
    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'Email này đã được đăng ký. Vui lòng đăng nhập.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);
    const id = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const initialWorkspace = sanitizeWorkspacePayload(body.initialData);

    const newAccount: StoredAccount = {
      id,
      name,
      email,
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
      data: initialWorkspace,
    };

    store.users.push(newAccount);
    writeAccountStore(store);

    const token = signSessionToken(id);
    setSessionCookie(res, token);

    res.status(201).json({
      user: {
        id: newAccount.id,
        name: newAccount.name,
        email: newAccount.email,
        createdAt: newAccount.createdAt,
      },
      data: newAccount.data,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    if (!hasValidCsrfCheck(req)) {
      res.status(403).json({ error: 'Yêu cầu không hợp lệ.' });
      return;
    }
    const body = (req.body || {}) as { email?: unknown; password?: unknown };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ email và mật khẩu.' });
      return;
    }

    const store = readAccountStore();
    const account = store.users.find((u) => u.email === email);
    if (!account || !verifyPassword(password, account.salt, account.passwordHash)) {
      res.status(401).json({ error: 'Email hoặc mật khẩu không chính xác.' });
      return;
    }

    const token = signSessionToken(account.id);
    setSessionCookie(res, token);

    res.json({
      user: {
        id: account.id,
        name: account.name,
        email: account.email,
        createdAt: account.createdAt,
      },
      data: account.data,
    });
  });

  app.put('/api/auth/profile', (req, res) => {
    if (!hasValidCsrfCheck(req)) {
      res.status(403).json({ error: 'Yêu cầu không hợp lệ.' });
      return;
    }
    const account = getAuthenticatedAccount(req);
    if (!account) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để cập nhật thông tin.' });
      return;
    }
    const body = (req.body || {}) as { name?: unknown };
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : '';
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên hiển thị hợp lệ.' });
      return;
    }

    const store = readAccountStore();
    const idx = store.users.findIndex((u) => u.id === account.id);
    if (idx === -1) {
      res.status(401).json({ error: 'Tài khoản không tồn tại.' });
      return;
    }

    store.users[idx] = {
      ...store.users[idx],
      name,
    };
    writeAccountStore(store);

    res.json({
      user: {
        id: store.users[idx].id,
        name: store.users[idx].name,
        email: store.users[idx].email,
        createdAt: store.users[idx].createdAt,
      },
    });
  });

  app.put('/api/auth/password', (req, res) => {
    if (!hasValidCsrfCheck(req)) {
      res.status(403).json({ error: 'Yêu cầu không hợp lệ.' });
      return;
    }
    const account = getAuthenticatedAccount(req);
    if (!account) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để đổi mật khẩu.' });
      return;
    }

    const body = (req.body || {}) as {
      currentPassword?: unknown;
      newPassword?: unknown;
    };
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword) {
      res.status(400).json({ error: 'Vui lòng nhập mật khẩu hiện tại.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'Mật khẩu mới phải dài từ 6 đến 128 ký tự.' });
      return;
    }

    const store = readAccountStore();
    const idx = store.users.findIndex((u) => u.id === account.id);
    if (idx === -1) {
      res.status(401).json({ error: 'Tài khoản không tồn tại.' });
      return;
    }

    if (!verifyPassword(currentPassword, store.users[idx].salt, store.users[idx].passwordHash)) {
      res.status(401).json({ error: 'Mật khẩu hiện tại không chính xác.' });
      return;
    }

    const newSalt = crypto.randomBytes(16).toString('hex');
    const newHash = hashPassword(newPassword, newSalt);
    store.users[idx] = {
      ...store.users[idx],
      salt: newSalt,
      passwordHash: newHash,
    };
    writeAccountStore(store);

    const token = signSessionToken(account.id);
    setSessionCookie(res, token);

    res.json({ ok: true });
  });

  app.post('/api/auth/logout', (req, res) => {
    if (!hasValidCsrfCheck(req)) {
      res.status(403).json({ error: 'Yêu cầu không hợp lệ.' });
      return;
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.put('/api/account/data', (req, res) => {
    if (!hasValidCsrfCheck(req)) {
      res.status(403).json({ error: 'Yêu cầu không hợp lệ.' });
      return;
    }
    const account = getAuthenticatedAccount(req);
    if (!account) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để lưu dữ liệu tài khoản.' });
      return;
    }

    const sanitized = sanitizeWorkspacePayload(req.body);
    const store = readAccountStore();
    const idx = store.users.findIndex((u) => u.id === account.id);
    if (idx === -1) {
      res.status(401).json({ error: 'Tài khoản không tồn tại.' });
      return;
    }

    store.users[idx] = {
      ...store.users[idx],
      data: sanitized,
    };
    writeAccountStore(store);
    res.json({ ok: true });
  });

  app.post('/api/ai/semantic-match', async (req, res) => {
    const result = await semanticMatchNotesWithGemini(req.body);
    res.status(result.status).json(result.payload);
  });

  app.post('/api/ai/analyze', async (req, res) => {
    const result = await analyzeNoteWithGemini(req.body);
    res.status(result.status).json(result.payload);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`NoteFlow server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
