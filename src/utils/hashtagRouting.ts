import type { HashtagRule, Note } from '../types/note';
import { normalizeVietnamese } from './storage';

const HASHTAG_RULES_KEY = 'noteflow_hashtag_rules_v1';

const BUILTIN_REGION_GROUPS: Array<{ regions: string[]; keywords: string[] }> = [
  {
    regions: ['Lập trình', 'Công nghệ'],
    keywords: [
      'laptrinh',
      'lap-trinh',
      'code',
      'coding',
      'programming',
      'dev',
      'react',
      'typescript',
      'javascript',
      'js',
      'ts',
      'html',
      'css',
      'tailwind',
      'frontend',
      'backend',
      'fullstack',
      'nodejs',
      'express',
      'api',
      'rest-api',
      'restapi',
      'http-status',
      'hooks',
      'python',
      'java',
      'git',
      'github',
      'bug',
      'debug',
    ],
  },
  {
    regions: ['Công nghệ'],
    keywords: [
      'congnghe',
      'cong-nghe',
      'tech',
      'technology',
      'docker',
      'devops',
      'container',
      'cloud',
      'vercel',
      'supabase',
      'ai',
      'gemini',
      'gemini-ai',
      'baomat',
      'bao-mat',
      'security',
      'api-key',
      'ui-ux',
      'uiux',
      'ux',
      'ui',
      'wcag',
      'accessibility',
      'design-system',
      'linux',
      'server',
      'network',
    ],
  },
  {
    regions: ['Học tập'],
    keywords: [
      'hoctap',
      'hoc-tap',
      'study',
      'assignment',
      'cntt4.0',
      'cntt',
      'onthi',
      'on-thi',
      'baitap',
      'bai-tap',
      'doan',
      'do-an',
      'giaotrinh',
      'monhoc',
      'mon-hoc',
      'khoahoc',
      'khoa-hoc',
      'course',
      'kienthuc',
      'kien-thuc',
      'tailieu',
      'tai-lieu',
      'sql',
      'database',
      'csdl',
      'chuanhoa',
      'chuan-hoa',
      'tienganh',
      'tieng-anh',
      'docsach',
      'doc-sach',
      'clean-code',
    ],
  },
  {
    regions: ['Dự án', 'Công việc'],
    keywords: [
      'duan',
      'du-an',
      'project',
      'projects',
      'sprint',
      'milestone',
      'release',
      'deploy',
      'launch',
      'trienkhai',
      'trien-khai',
      'spec',
      'yeucau',
      'yeu-cau',
      'asm',
      'capstone',
      'roadmap',
    ],
  },
  {
    regions: ['Công việc', 'Kế hoạch'],
    keywords: [
      'congviec',
      'cong-viec',
      'work',
      'job',
      'office',
      'vanphong',
      'van-phong',
      'cuochop',
      'cuoc-hop',
      'meeting',
      'baocao',
      'bao-cao',
      'report',
      'khachhang',
      'khach-hang',
      'client',
      'kpi',
      'nhiemvu',
      'nhiem-vu',
      'email',
    ],
  },
  {
    regions: ['Kế hoạch', 'Công việc'],
    keywords: [
      'kehoach',
      'ke-hoach',
      'plan',
      'planning',
      'lotrinh',
      'lo-trinh',
      'muctieu',
      'muc-tieu',
      'goal',
      'goals',
      'schedule',
      'deadline',
      'kynang',
      'ky-nang',
      'todo',
      'task',
      'checklist',
    ],
  },
  {
    regions: ['Cá nhân'],
    keywords: [
      'canhan',
      'ca-nhan',
      'personal',
      'life',
      'doisong',
      'doi-song',
      'suckhoe',
      'suc-khoe',
      'health',
      'giadinh',
      'gia-dinh',
      'family',
      'taichinh',
      'tai-chinh',
      'finance',
      'chitieu',
      'chi-tieu',
      'dulich',
      'du-lich',
      'travel',
      'nhatky',
      'nhat-ky',
      'diary',
      'journal',
      'muasam',
      'mua-sam',
      'shopping',
      'sothich',
      'so-thich',
    ],
  },
  {
    regions: ['Ý tưởng'],
    keywords: [
      'ytuong',
      'y-tuong',
      'idea',
      'ideas',
      'brainstorm',
      'sanpham',
      'san-pham',
      'product',
      'startup',
      'sangtao',
      'sang-tao',
      'flashcard',
      'spaced-repetition',
      'nangsuat',
      'nang-suat',
      'tudonghoa',
      'tu-dong-hoa',
      'saoluu',
      'sao-luu',
    ],
  },
];

function compactToken(value: string): string {
  return normalizeVietnamese(value)
    .replace(/^#/, '')
    .replace(/[^a-z0-9.]+/g, '');
}

export function loadHashtagRules(): HashtagRule[] {
  try {
    const raw = localStorage.getItem(HASHTAG_RULES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is HashtagRule =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof (item as HashtagRule).tag === 'string' &&
            typeof (item as HashtagRule).region === 'string'
        )
    );
  } catch {
    return [];
  }
}

export function saveHashtagRules(rules: HashtagRule[]): void {
  try {
    localStorage.setItem(HASHTAG_RULES_KEY, JSON.stringify(rules));
  } catch {
    // ignore storage quota errors
  }
}

export function extractHashtagsFromContent(content: string): string[] {
  const matches = content.match(/(?:^|\s)#([a-zA-Z0-9_\-\u00C0-\u1EF9]{2,32})/g);
  if (!matches) return [];
  const extracted: string[] = [];
  for (const m of matches) {
    const tag = m.trim().replace(/^#/, '');
    // Skip hex colors like #fff, #0f172a, #2563eb
    if (/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(tag)) continue;
    if (!extracted.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      extracted.push(tag);
    }
  }
  return extracted;
}

export interface HashtagMatchResult {
  region: string;
  matchedTag: string;
}

/**
 * Finds the best matching region for a set of hashtags.
 * Priority:
 * 1. User-defined custom hashtag rules
 * 2. Direct name similarity with an existing region
 * 3. Built-in topic keyword mapping (with fallback aliases for user regions)
 * 4. Co-occurrence similarity with other notes already stored in regions
 */
export function findMatchingRegionByHashtags(
  tags: string[],
  availableRegions: string[],
  allNotes: Note[],
  customRules: HashtagRule[] = []
): HashtagMatchResult | null {
  if (tags.length === 0 || availableRegions.length === 0) return null;

  const regionLookup = new Map<string, string>();
  for (const reg of availableRegions) {
    regionLookup.set(compactToken(reg), reg);
  }

  // Check newest/last tags first so newly attached hashtag takes priority
  const orderedTags = [...tags].reverse();

  for (const rawTag of orderedTags) {
    const cleanTag = rawTag.replace(/^#/, '').trim();
    const tagNorm = normalizeVietnamese(cleanTag);
    const tagCompact = compactToken(cleanTag);
    if (!tagCompact) continue;

    // 1. Custom user rule match
    const custom = customRules.find(
      (r) => compactToken(r.tag) === tagCompact && availableRegions.includes(r.region)
    );
    if (custom) {
      return { region: custom.region, matchedTag: cleanTag };
    }

    // 2. Direct match or substring match against region name
    if (regionLookup.has(tagCompact)) {
      return { region: regionLookup.get(tagCompact)!, matchedTag: cleanTag };
    }
    for (const [regCompact, regName] of regionLookup.entries()) {
      if (
        regCompact.length >= 3 &&
        (tagCompact.includes(regCompact) || regCompact.includes(tagCompact))
      ) {
        return { region: regName, matchedTag: cleanTag };
      }
    }

    // 3. Built-in semantic dictionary match
    for (const group of BUILTIN_REGION_GROUPS) {
      const targetRegion = group.regions
        .map((r) => regionLookup.get(compactToken(r)))
        .find((found): found is string => Boolean(found));
      if (!targetRegion) continue;

      const matched = group.keywords.some((kw) => {
        const kwNorm = normalizeVietnamese(kw);
        const kwCompact = compactToken(kw);
        return (
          tagNorm === kwNorm ||
          tagCompact === kwCompact ||
          (kwCompact.length >= 4 && tagCompact.includes(kwCompact))
        );
      });
      if (matched) {
        return { region: targetRegion, matchedTag: cleanTag };
      }
    }
  }

  // 4. Co-occurrence similarity across existing notes
  const regionScores = new Map<string, { score: number; tag: string }>();
  for (const rawTag of orderedTags) {
    const cleanTag = rawTag.replace(/^#/, '').trim();
    const tagCompact = compactToken(cleanTag);
    if (!tagCompact) continue;

    for (const note of allNotes) {
      if (note.isTrashed || !availableRegions.includes(note.category)) continue;
      const hasSimilarTag = note.tags.some((t) => compactToken(t) === tagCompact);
      if (hasSimilarTag) {
        const prev = regionScores.get(note.category);
        regionScores.set(note.category, {
          score: (prev?.score ?? 0) + 1,
          tag: prev?.tag ?? cleanTag,
        });
      }
    }
  }

  let bestRegion: string | null = null;
  let bestScore = 0;
  let bestTag = '';
  for (const [reg, info] of regionScores.entries()) {
    if (info.score > bestScore) {
      bestScore = info.score;
      bestRegion = reg;
      bestTag = info.tag;
    }
  }

  if (bestRegion && bestScore > 0) {
    return { region: bestRegion, matchedTag: bestTag };
  }

  return null;
}
