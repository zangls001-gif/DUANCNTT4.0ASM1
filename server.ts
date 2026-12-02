import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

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

type AiAction = 'summarize' | 'smart-title' | 'categorize' | 'extract-tasks';

interface AnalyzeRequestBody {
  action?: AiAction;
  title?: string;
  content?: string;
  existingCategories?: string[];
}

interface SemanticMatchNoteInput {
  id: string;
  title: string;
  category: string;
  tags: string[];
  excerpt: string;
}

interface SemanticMatchRequestBody {
  query?: string;
  notes?: SemanticMatchNoteInput[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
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

function parseModelJson<T>(rawText: string | undefined, fallback: T): T {
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return fallback;
  return JSON.parse(cleaned) as T;
}

function mapGeminiError(err: unknown): { status: number; message: string; code?: string } {
  const errObj = err && typeof err === 'object' ? (err as { status?: number; message?: string }) : {};
  const rawMessage = err instanceof Error ? err.message : String(errObj.message ?? err);
  const httpStatus = typeof errObj.status === 'number' ? errObj.status : undefined;
  console.error('[Gemini AI Error]', httpStatus ?? '', rawMessage);
  const lower = rawMessage.toLowerCase();

  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied')
  ) {
    return {
      status: 401,
      code: 'AUTH_ERROR',
      message: 'Khóa API Gemini không hợp lệ hoặc chưa được cấp quyền. Vui lòng kiểm tra GEMINI_API_KEY trong phần Settings > Secrets.',
    };
  }
  if (httpStatus === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RATE_LIMIT',
      message: 'Đã vượt quá giới hạn lượt gọi Gemini API hiện tại. Vui lòng đợi một lát rồi thử lại.',
    };
  }
  if (httpStatus === 404 || lower.includes('not_found')) {
    return {
      status: 502,
      code: 'MODEL_NOT_FOUND',
      message: 'Mô hình AI được yêu cầu hiện không khả dụng. Vui lòng thử lại sau.',
    };
  }
  if (
    httpStatus === 503 ||
    lower.includes('timeout') ||
    lower.includes('unavailable') ||
    lower.includes('fetch failed') ||
    lower.includes('network') ||
    lower.includes('enotfound') ||
    lower.includes('etimedout')
  ) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Dịch vụ Gemini AI đang tạm bận hoặc phản hồi chậm. Vui lòng thử lại sau vài giây.',
    };
  }
  return {
    status: 500,
    code: `UPSTREAM_${httpStatus ?? 'UNKNOWN'}`,
    message: 'Không thể xử lý yêu cầu AI vào lúc này. Các chức năng ghi chú cá nhân vẫn hoạt động bình thường.',
  };
}

function withTimeout<T>(promise: Promise<T>, ms = 14000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Request timeout while waiting for Gemini AI'));
    }, ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function generateWithFallback<T>(
  runner: (model: string, thinkingLevel: ThinkingLevel) => Promise<T>
): Promise<T> {
  try {
    return await withTimeout(runner('gemini-4-hydrogen', ThinkingLevel.LOW), 14000);
  } catch (err) {
    const errObj = err && typeof err === 'object' ? (err as { status?: number; message?: string }) : {};
    const status = errObj.status;
    const msg = (errObj.message ?? '').toLowerCase();
    const isTransient = status === 503 || status === 500 || status === 429 || msg.includes('timeout') || msg.includes('unavailable');
    if (isTransient) {
      return await withTimeout(runner('gemini-3.1-flash-lite', ThinkingLevel.MINIMAL), 12000);
    }
    throw err;
  }
}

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
    res.json({ ok: true, aiConfigured: Boolean(getGeminiClient()) });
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
    const body = (req.body || {}) as SemanticMatchRequestBody;
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    const rawNotes = Array.isArray(body.notes) ? body.notes.slice(0, 50) : [];

    if (!query || query.length < 2) {
      res.status(400).json({ error: 'Vui lòng nhập từ khóa hoặc chủ đề cần tìm theo ý nghĩa.' });
      return;
    }

    if (rawNotes.length === 0) {
      res.json({ matches: [] });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.',
      });
      return;
    }

    const notesCatalog = rawNotes
      .map(
        (n, idx) =>
          `[${idx + 1}] id="${n.id}" | danh_muc="${n.category}" | tags="${(n.tags || []).join(', ')}" | tieu_de="${n.title}" | tom_tat="${(n.excerpt || '').slice(0, 220)}"`
      )
      .join('\n');

    try {
      const response = await generateWithFallback((model, thinkingLevel) =>
        ai.models.generateContent({
          model,
          contents: `Người dùng muốn tìm các ghi chú liên quan đến chủ đề/ý nghĩa: "${query}".\n\nDanh sách ghi chú hiện có:\n${notesCatalog}\n\nHãy chọn các ghi chú phù hợp nhất về mặt ngữ nghĩa hoặc chủ đề (kể cả khi dùng từ đồng nghĩa hoặc cách diễn đạt khác), xếp theo độ phù hợp giảm dần.`,
          config: {
            systemInstruction:
              'Bạn là bộ máy tìm kiếm ngữ nghĩa cho ứng dụng ghi chú tiếng Việt NoteFlow. Chỉ trả về các id có trong danh sách đầu vào, kèm lý do ngắn gọn dưới 15 từ bằng tiếng Việt. Nếu không có ghi chú nào liên quan, trả về mảng rỗng [].',
            thinkingConfig: { thinkingLevel },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                matches: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING, description: 'ID chính xác của ghi chú phù hợp.' },
                      reason: { type: Type.STRING, description: 'Lý do liên quan ngắn gọn bằng tiếng Việt.' },
                    },
                    required: ['id', 'reason'],
                  },
                },
              },
              required: ['matches'],
            },
          },
        })
      );

      const validIds = new Set(rawNotes.map((n) => n.id));
      const parsed = parseModelJson<{ matches?: Array<{ id?: string; reason?: string }> }>(
        response.text,
        { matches: [] }
      );
      const matches = Array.isArray(parsed.matches)
        ? parsed.matches
            .filter((m): m is { id: string; reason: string } => Boolean(m?.id && validIds.has(m.id)))
            .map((m) => ({
              id: m.id,
              reason: typeof m.reason === 'string' && m.reason.trim() ? m.reason.trim() : 'Liên quan theo chủ đề tìm kiếm',
            }))
        : [];

      res.json({ matches });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
  });

  app.post('/api/ai/analyze', async (req, res) => {
    const body = (req.body || {}) as AnalyzeRequestBody;
    const action = body.action;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const content = typeof body.content === 'string' ? body.content.trim() : '';
    const existingCategories = Array.isArray(body.existingCategories)
      ? body.existingCategories.filter((c): c is string => typeof c === 'string' && c.trim().length > 0).slice(0, 15)
      : [];

    if (!action || !['summarize', 'smart-title', 'categorize', 'extract-tasks'].includes(action)) {
      res.status(400).json({ error: 'Loại tác vụ AI không hợp lệ.' });
      return;
    }

    if (!content || content.length < 10) {
      res.status(400).json({ error: 'Nội dung ghi chú quá ngắn hoặc đang trống. Vui lòng nhập ít nhất 10 ký tự trước khi phân tích.' });
      return;
    }

    if (content.length > 20000) {
      res.status(400).json({ error: 'Nội dung ghi chú vượt quá giới hạn 20.000 ký tự cho mỗi lần phân tích.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa trong Settings > Secrets để dùng tính năng AI.',
      });
      return;
    }

    const noteContext = `Tiêu đề hiện tại: ${title || '(Chưa có tiêu đề)'}\n\nNội dung ghi chú:\n${content}`;

    try {
      if (action === 'summarize') {
        const response = await generateWithFallback((model, thinkingLevel) =>
          ai.models.generateContent({
            model,
            contents: `Hãy tóm tắt ghi chú sau đây bằng tiếng Việt rõ ràng, súc tích:\n\n${noteContext}`,
            config: {
              systemInstruction:
                'Bạn là trợ lý quản lý ghi chú cá nhân NoteFlow. Luôn trả lời bằng tiếng Việt tự nhiên, chuyên nghiệp, bám sát nội dung gốc, không bịa đặt thông tin.',
              thinkingConfig: { thinkingLevel },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  summary: {
                    type: Type.STRING,
                    description: 'Đoạn tóm tắt ngắn gọn 2-3 câu về ý chính của ghi chú.',
                  },
                  keyPoints: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Tối đa 4 gạch đầu dòng các ý quan trọng nhất.',
                  },
                },
                required: ['summary', 'keyPoints'],
              },
            },
          })
        );
        const parsed = parseModelJson<{ summary?: string; keyPoints?: string[] }>(response.text, {});
        res.json({
          action,
          data: {
            summary: typeof parsed.summary === 'string' ? parsed.summary : '',
            keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
          },
        });
        return;
      }

      if (action === 'smart-title') {
        const response = await generateWithFallback((model, thinkingLevel) =>
          ai.models.generateContent({
            model,
            contents: `Phân tích nội dung ghi chú sau và đề xuất đúng 3 tiêu đề tiếng Việt ngắn gọn, rõ nghĩa, dễ tìm kiếm:\n\n${noteContext}`,
            config: {
              systemInstruction:
                'Bạn là trợ lý đặt tiêu đề ghi chú. Trả về đúng 3 phương án tiêu đề khác nhau (ngắn gọn dưới 12 từ mỗi tiêu đề), không dùng dấu ngoặc kép thừa.',
              thinkingConfig: { thinkingLevel },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  titles: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Danh sách đúng 3 tiêu đề tiếng Việt phù hợp nhất.',
                  },
                },
                required: ['titles'],
              },
            },
          })
        );
        const parsed = parseModelJson<{ titles?: string[] }>(response.text, {});
        const titles = Array.isArray(parsed.titles) ? parsed.titles.slice(0, 3) : [];
        res.json({ action, data: { titles } });
        return;
      }

      if (action === 'categorize') {
        const catHint = existingCategories.length > 0
          ? `Ưu tiên chọn trong các danh mục hiện có nếu phù hợp (${existingCategories.join(', ')}), hoặc đề xuất 1 danh mục mới ngắn gọn bằng tiếng Việt.`
          : 'Đề xuất 1 danh mục ngắn gọn bằng tiếng Việt (ví dụ: Học tập, Công nghệ, Lập trình, Kế hoạch, Ý tưởng, Công việc).';

        const response = await generateWithFallback((model, thinkingLevel) =>
          ai.models.generateContent({
            model,
            contents: `Phân loại ghi chú sau và gợi ý tối đa 5 từ khóa (Tags) ngắn gọn.\n${catHint}\n\n${noteContext}`,
            config: {
              systemInstruction:
                'Bạn là trợ lý phân loại tri thức cá nhân. Tags cần ngắn gọn (1-3 từ, viết thường hoặc chuẩn hóa, không có dấu #). Tối đa 5 tags.',
              thinkingConfig: { thinkingLevel },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  category: {
                    type: Type.STRING,
                    description: 'Tên 1 danh mục phù hợp nhất.',
                  },
                  tags: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Tối đa 5 từ khóa tags liên quan.',
                  },
                },
                required: ['category', 'tags'],
              },
            },
          })
        );
        const parsed = parseModelJson<{ category?: string; tags?: string[] }>(response.text, {});
        const tags = Array.isArray(parsed.tags)
          ? parsed.tags.map((t: string) => String(t).replace(/^#/, '').trim()).filter(Boolean).slice(0, 5)
          : [];
        res.json({
          action,
          data: {
            category: typeof parsed.category === 'string' && parsed.category.trim() ? parsed.category.trim() : 'Chung',
            tags,
          },
        });
        return;
      }

      if (action === 'extract-tasks') {
        const response = await generateWithFallback((model, thinkingLevel) =>
          ai.models.generateContent({
            model,
            contents: `Trích xuất các công việc cần làm, hành động cụ thể hoặc mục tiêu xuất hiện trong ghi chú sau:\n\n${noteContext}`,
            config: {
              systemInstruction:
                'Bạn là trợ lý trích xuất đầu việc (Action Items). Mỗi đầu việc cần viết dạng câu mệnh lệnh/hành động ngắn gọn bằng tiếng Việt. Nếu ghi chú không có công việc cụ thể nào, trả về mảng rỗng [].',
              thinkingConfig: { thinkingLevel },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  tasks: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Danh sách các đầu việc cụ thể trích xuất từ ghi chú.',
                  },
                },
                required: ['tasks'],
              },
            },
          })
        );
        const parsed = parseModelJson<{ tasks?: string[] }>(response.text, {});
        const tasks = Array.isArray(parsed.tasks)
          ? parsed.tasks.map((t: string) => String(t).trim()).filter(Boolean).slice(0, 12)
          : [];
        res.json({ action, data: { tasks } });
        return;
      }
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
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
