import type { Note, NoteTask } from '../types/note';

export const DEFAULT_CATEGORIES: string[] = [
  'Công việc',
  'Cá nhân',
  'Học tập',
  'Ý tưởng',
  'Dự án',
];

const NOTES_STORAGE_KEY = 'noteflow_notes_v1';
const INITIALIZED_STORAGE_KEY = 'noteflow_initialized_v1';
const REGIONS_STORAGE_KEY = 'noteflow_regions_v1';

export function loadRegions(seedCategories: string[], notes: Note[]): string[] {
  const fromNotes = notes
    .filter((n) => !n.isTrashed && n.category.trim())
    .map((n) => n.category.trim());

  try {
    const raw = localStorage.getItem(REGIONS_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const stored = parsed
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim());
        return Array.from(new Set([...stored, ...fromNotes]));
      }
    }
  } catch {
    // ignore malformed regions storage
  }

  return Array.from(new Set([...seedCategories, ...fromNotes]));
}

export function saveRegions(regions: string[]): void {
  try {
    localStorage.setItem(REGIONS_STORAGE_KEY, JSON.stringify(regions));
  } catch {
    // ignore storage quota error
  }
}

export function getRegionDomId(regionName: string): string {
  const slug = normalizeVietnamese(regionName)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `region-${slug || 'chung'}`;
}

export function generateId(prefix = 'note'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeTask(raw: unknown): NoteTask | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const text = typeof obj.text === 'string' ? obj.text.trim() : '';
  if (!text) return null;
  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : generateId('task'),
    text,
    completed: Boolean(obj.completed),
  };
}

export function sanitizeNote(raw: unknown): Note | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const now = new Date().toISOString();

  const title = typeof obj.title === 'string' ? obj.title : '';
  const content = typeof obj.content === 'string' ? obj.content : '';
  const category = typeof obj.category === 'string' && obj.category.trim() ? obj.category.trim() : 'Chung';

  if (!title.trim() && !content.trim()) {
    return null;
  }

  const tags = Array.isArray(obj.tags)
    ? Array.from(
        new Set(
          obj.tags
            .filter((t): t is string => typeof t === 'string')
            .map((t) => t.replace(/^#/, '').trim())
            .filter(Boolean)
        )
      ).slice(0, 12)
    : [];

  const tasks = Array.isArray(obj.tasks)
    ? obj.tasks.map(sanitizeTask).filter((t): t is NoteTask => t !== null)
    : [];

  const createdAt =
    typeof obj.createdAt === 'string' && !Number.isNaN(Date.parse(obj.createdAt))
      ? obj.createdAt
      : now;
  const updatedAt =
    typeof obj.updatedAt === 'string' && !Number.isNaN(Date.parse(obj.updatedAt))
      ? obj.updatedAt
      : createdAt;

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : generateId('note'),
    title: title.trim() || 'Ghi chú chưa đặt tên',
    content,
    category,
    tags,
    isPinned: Boolean(obj.isPinned),
    isFavorite: Boolean(obj.isFavorite),
    isArchived: Boolean(obj.isArchived),
    isTrashed: Boolean(obj.isTrashed),
    tasks,
    aiSummary: typeof obj.aiSummary === 'string' && obj.aiSummary.trim() ? obj.aiSummary.trim() : undefined,
    createdAt,
    updatedAt,
  };
}

export function getDefaultGuestState(seedCategories: string[] = DEFAULT_CATEGORIES): {
  notes: Note[];
  regions: string[];
} {
  return {
    notes: [],
    regions: Array.from(new Set(seedCategories.map((c) => c.trim()).filter(Boolean))),
  };
}

export function loadInitialNotes(): Note[] {
  try {
    const initialized = localStorage.getItem(INITIALIZED_STORAGE_KEY);
    const rawNotes = localStorage.getItem(NOTES_STORAGE_KEY);

    if (initialized !== 'true') {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify([]));
      localStorage.setItem(INITIALIZED_STORAGE_KEY, 'true');
      return [];
    }

    if (!rawNotes) {
      return [];
    }

    const parsed: unknown = JSON.parse(rawNotes);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.map(sanitizeNote).filter((n): n is Note => n !== null);
  } catch {
    return [];
  }
}

export function saveNotes(notes: Note[]): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    localStorage.setItem(INITIALIZED_STORAGE_KEY, 'true');
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Không thể lưu vào bộ nhớ trình duyệt (localStorage có thể đã đầy hoặc bị chặn).',
    };
  }
}

export function normalizeVietnamese(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function formatDateVi(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeVi(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
