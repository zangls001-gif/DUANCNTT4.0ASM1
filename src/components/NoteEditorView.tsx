import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FolderKanban,
  Hash,
  Pin,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Note, NoteTask } from '../types/note';
import { formatDateTimeVi, generateId } from '../utils/storage';
import { extractHashtagsFromContent, type HashtagMatchResult } from '../utils/hashtagRouting';

interface NoteEditorViewProps {
  note: Note | null;
  categories: string[];
  defaultCategory?: string;
  onBack: () => void;
  onResolveRegionFromTags?: (tags: string[], currentRegion: string) => HashtagMatchResult | null;
  onSuggestRegionFromTags?: (tags: string[]) => HashtagMatchResult | null;
  onAddHashtagRule?: (tag: string, region: string) => void;
  onCreateRegion?: (name: string) => { ok: boolean; error?: string };
  onNotifyAutoRoute?: (info: {
    noteId?: string;
    noteTitle: string;
    fromRegion: string;
    toRegion: string;
    matchedTag: string;
  }) => void;
  onSave: (draft: {
    id?: string;
    title: string;
    content: string;
    category: string;
    tags: string[];
    tasks: NoteTask[];
    aiSummary?: string;
  }) => Note | null;
  onTogglePin: (noteId: string) => void;
  onToggleFavorite: (noteId: string) => void;
  onToggleArchive: (noteId: string) => void;
  onTrashNote: (noteId: string) => void;
  onOpenAiForNote: (noteId: string) => void;
}

export function NoteEditorView({
  note,
  categories,
  defaultCategory,
  onBack,
  onResolveRegionFromTags,
  onSuggestRegionFromTags,
  onAddHashtagRule,
  onCreateRegion,
  onNotifyAutoRoute,
  onSave,
  onTogglePin,
  onToggleFavorite,
  onToggleArchive,
  onTrashNote,
  onOpenAiForNote,
}: NoteEditorViewProps) {
  const fallbackCategory = defaultCategory || categories[0] || 'Học tập';
  const [title, setTitle] = useState(note?.title ?? '');
  const [content, setContent] = useState(note?.content ?? '');
  const [category, setCategory] = useState(note?.category ?? fallbackCategory);
  const [customCategoryMode, setCustomCategoryMode] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [tags, setTags] = useState<string[]>(note?.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [tasks, setTasks] = useState<NoteTask[]>(note?.tasks ?? []);
  const [newTaskInput, setNewTaskInput] = useState('');
  const [aiSummary, setAiSummary] = useState<string | undefined>(note?.aiSummary);
  const [isDirty, setIsDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [autoMoveFeedback, setAutoMoveFeedback] = useState<{
    tag: string;
    fromRegion: string;
    toRegion: string;
    needsSave: boolean;
  } | null>(null);
  const [routeNotice, setRouteNotice] = useState<{
    type: 'info' | 'empty';
    message: string;
  } | null>(null);
  const [manualRulePrompt, setManualRulePrompt] = useState<{
    tag: string;
    targetRegion: string;
    saveRule: boolean;
  } | null>(null);

  const tagInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTitle(note?.title ?? '');
    setContent(note?.content ?? '');
    setCategory(note?.category ?? defaultCategory ?? (categories[0] || 'Học tập'));
    setCustomCategoryMode(false);
    setCustomCategoryInput('');
    setTags(note?.tags ?? []);
    setTagInput('');
    setTasks(note?.tasks ?? []);
    setNewTaskInput('');
    setAiSummary(note?.aiSummary);
    setIsDirty(false);
    setSaveStatus(note ? 'saved' : 'idle');
    setValidationError(null);
    setAutoMoveFeedback(null);
    setRouteNotice(null);
    setManualRulePrompt(null);
  }, [note?.id, defaultCategory]);

  // Keep external updates (like pin/favorite/ai applied) synced when not dirty
  useEffect(() => {
    if (note && !isDirty) {
      setTitle(note.title);
      setContent(note.content);
      setCategory(note.category);
      setTags(note.tags);
      setTasks(note.tasks);
      setAiSummary(note.aiSummary);
    }
  }, [note, isDirty]);

  const effectiveCategory = customCategoryMode
    ? customCategoryInput.trim() || category
    : category;

  const availableCategories = useMemo(
    () => Array.from(new Set([...categories, category].filter(Boolean))),
    [categories, category]
  );

  // Collect all tags from tag list, pending tag input, and #hashtags inside content
  const candidateHashtags = useMemo(() => {
    const pending = tagInput.replace(/^#/, '').trim();
    const bodyTags = extractHashtagsFromContent(content);
    const all = [...tags, ...bodyTags, ...(pending ? [pending] : [])];
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const item of all) {
      const clean = item.replace(/^#/, '').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(clean);
      }
    }
    return unique;
  }, [tags, tagInput, content]);

  const liveSuggestedMatch = useMemo(() => {
    if (!onSuggestRegionFromTags || candidateHashtags.length === 0) return null;
    const match = onSuggestRegionFromTags(candidateHashtags);
    if (!match || match.region === effectiveCategory) return null;
    return match;
  }, [onSuggestRegionFromTags, candidateHashtags, effectiveCategory]);

  const syncExtractedTags = (): string[] => {
    const pending = tagInput.replace(/^#/, '').trim();
    const bodyTags = extractHashtagsFromContent(content);
    const merged: string[] = [...tags];
    for (const item of [...bodyTags, ...(pending ? [pending] : [])]) {
      const clean = item.replace(/^#/, '').trim();
      if (!clean) continue;
      if (!merged.some((t) => t.toLowerCase() === clean.toLowerCase())) {
        merged.push(clean);
      }
    }
    const capped = merged.slice(0, 12);
    if (capped.length !== tags.length) {
      setTags(capped);
      setIsDirty(true);
    }
    if (pending) {
      setTagInput('');
    }
    return capped;
  };

  const applyRegionTransition = (
    targetRegion: string,
    matchedTag: string,
    nextTags: string[]
  ) => {
    const prevRegion = effectiveCategory;
    setCategory(targetRegion);
    setCustomCategoryMode(false);
    setCustomCategoryInput('');
    setRouteNotice(null);
    setManualRulePrompt(null);

    // If editing an existing saved note with no unsaved edits, persist immediately so moving feels instant
    if (note && !isDirty) {
      const saved = onSave({
        id: note.id,
        title: title.trim() || 'Ghi chú chưa đặt tên',
        content,
        category: targetRegion,
        tags: nextTags,
        tasks,
        aiSummary,
      });
      if (saved) {
        setIsDirty(false);
        setSaveStatus('saved');
        setAutoMoveFeedback({
          tag: matchedTag,
          fromRegion: prevRegion,
          toRegion: targetRegion,
          needsSave: false,
        });
        onNotifyAutoRoute?.({
          noteId: saved.id,
          noteTitle: saved.title,
          fromRegion: prevRegion,
          toRegion: targetRegion,
          matchedTag,
        });
        return;
      }
    }

    setIsDirty(true);
    setAutoMoveFeedback({
      tag: matchedTag,
      fromRegion: prevRegion,
      toRegion: targetRegion,
      needsSave: true,
    });
    onNotifyAutoRoute?.({
      noteId: note?.id,
      noteTitle: title.trim() || 'Ghi chú mới',
      fromRegion: prevRegion,
      toRegion: targetRegion,
      matchedTag,
    });
  };

  const handleAddTag = () => {
    const clean = tagInput.replace(/^#/, '').trim();
    if (!clean) return;
    const nextTags = tags.some((t) => t.toLowerCase() === clean.toLowerCase())
      ? tags
      : [...tags, clean].slice(0, 12);

    if (nextTags.length !== tags.length) {
      setTags(nextTags);
      setIsDirty(true);
    }
    setTagInput('');
    setRouteNotice(null);
    setManualRulePrompt(null);

    if (onResolveRegionFromTags) {
      const matched = onResolveRegionFromTags([clean], effectiveCategory);
      if (matched && matched.region !== effectiveCategory) {
        const prevRegion = effectiveCategory;
        setCategory(matched.region);
        setCustomCategoryMode(false);
        setCustomCategoryInput('');
        setIsDirty(true);
        setAutoMoveFeedback({
          tag: matched.matchedTag,
          fromRegion: prevRegion,
          toRegion: matched.region,
          needsSave: true,
        });
        onNotifyAutoRoute?.({
          noteId: note?.id,
          noteTitle: title.trim() || 'Ghi chú mới',
          fromRegion: prevRegion,
          toRegion: matched.region,
          matchedTag: matched.matchedTag,
        });
      }
    }
  };

  const handleRouteByHashtags = () => {
    const nextTags = syncExtractedTags();
    setAutoMoveFeedback(null);

    if (nextTags.length === 0) {
      setManualRulePrompt(null);
      setRouteNotice({
        type: 'empty',
        message:
          'Chưa có #hashtag nào để phân vùng. Hãy nhập tag ở ô Từ khóa (ví dụ: cong-viec, hoc-tap, du-an, y-tuong, ca-nhan, react) hoặc gõ #hashtag ngay trong nội dung ghi chú rồi bấm lại.',
      });
      tagInputRef.current?.focus();
      return;
    }

    const matched = onSuggestRegionFromTags ? onSuggestRegionFromTags(nextTags) : null;

    if (matched) {
      if (matched.region !== effectiveCategory) {
        applyRegionTransition(matched.region, matched.matchedTag, nextTags);
        return;
      }

      setManualRulePrompt(null);
      setRouteNotice({
        type: 'info',
        message: `Ghi chú đã nằm đúng vùng "${effectiveCategory}" dựa trên #${matched.matchedTag}.`,
      });
      return;
    }

    // No existing built-in or custom rule matched yet: let user assign & remember a rule right here
    const primaryTag = nextTags[nextTags.length - 1];
    const fallbackTarget =
      availableCategories.find((c) => c !== effectiveCategory) || availableCategories[0] || effectiveCategory;

    setRouteNotice(null);
    setManualRulePrompt({
      tag: primaryTag,
      targetRegion: fallbackTarget,
      saveRule: true,
    });
  };

  const handleConfirmManualRuleRoute = () => {
    if (!manualRulePrompt) return;
    const { tag, targetRegion, saveRule } = manualRulePrompt;
    if (!targetRegion) return;

    if (saveRule && onAddHashtagRule) {
      onAddHashtagRule(tag, targetRegion);
    }

    if (targetRegion !== effectiveCategory) {
      applyRegionTransition(targetRegion, tag, tags);
    } else {
      setManualRulePrompt(null);
      setRouteNotice({
        type: 'info',
        message: `Đã lưu quy tắc #${tag} → vùng "${targetRegion}".`,
      });
    }
  };

  const handleCreateRegionFromTag = () => {
    if (!manualRulePrompt || !onCreateRegion) return;
    const formattedName =
      manualRulePrompt.tag.charAt(0).toUpperCase() + manualRulePrompt.tag.slice(1).replace(/[-_]+/g, ' ');
    const res = onCreateRegion(formattedName);
    if (res.ok || availableCategories.some((c) => c.toLowerCase() === formattedName.toLowerCase())) {
      if (manualRulePrompt.saveRule && onAddHashtagRule) {
        onAddHashtagRule(manualRulePrompt.tag, formattedName);
      }
      applyRegionTransition(formattedName, manualRulePrompt.tag, tags);
    }
  };

  const handleRemoveTag = (target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
    setIsDirty(true);
  };

  const handleAddTask = () => {
    const clean = newTaskInput.trim();
    if (!clean) return;
    setTasks((prev) => [...prev, { id: generateId('task'), text: clean, completed: false }]);
    setNewTaskInput('');
    setIsDirty(true);
  };

  const handleToggleTask = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t))
    );
    setIsDirty(true);
  };

  const handleRemoveTask = (taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    setIsDirty(true);
  };

  const performSave = (): Note | null => {
    if (!title.trim() && !content.trim()) {
      setValidationError('Vui lòng nhập tiêu đề hoặc nội dung trước khi lưu ghi chú.');
      return null;
    }
    setValidationError(null);
    setSaveStatus('saving');

    // Also extract any #hashtags written directly inside the note body
    const bodyTags = extractHashtagsFromContent(content);
    const mergedTags = Array.from(new Set([...tags, ...bodyTags])).slice(0, 12);
    let targetRegion = effectiveCategory || 'Chung';

    let bodyMoveInfo: { fromRegion: string; toRegion: string; matchedTag: string } | null = null;

    if (bodyTags.length > 0 && onResolveRegionFromTags) {
      const matched = onResolveRegionFromTags(bodyTags, targetRegion);
      if (matched && matched.region !== targetRegion) {
        bodyMoveInfo = {
          fromRegion: targetRegion,
          toRegion: matched.region,
          matchedTag: matched.matchedTag,
        };
        targetRegion = matched.region;
        setCategory(matched.region);
        setCustomCategoryMode(false);
        setCustomCategoryInput('');
      }
    }
    if (mergedTags.length !== tags.length) {
      setTags(mergedTags);
    }

    const saved = onSave({
      id: note?.id,
      title: title.trim() || 'Ghi chú chưa đặt tên',
      content,
      category: targetRegion,
      tags: mergedTags,
      tasks,
      aiSummary,
    });

    if (saved) {
      setCustomCategoryMode(false);
      setCustomCategoryInput('');
      setCategory(saved.category);
      setIsDirty(false);
      setSaveStatus('saved');
      setAutoMoveFeedback((prev) => (prev ? { ...prev, needsSave: false } : null));
      if (bodyMoveInfo) {
        setAutoMoveFeedback({
          tag: bodyMoveInfo.matchedTag,
          fromRegion: bodyMoveInfo.fromRegion,
          toRegion: bodyMoveInfo.toRegion,
          needsSave: false,
        });
        onNotifyAutoRoute?.({
          noteId: saved.id,
          noteTitle: saved.title,
          fromRegion: bodyMoveInfo.fromRegion,
          toRegion: bodyMoveInfo.toRegion,
          matchedTag: bodyMoveInfo.matchedTag,
        });
      }
    } else {
      setSaveStatus('idle');
    }
    return saved;
  };

  const handleAiShortcut = () => {
    if (note && !isDirty) {
      onOpenAiForNote(note.id);
      return;
    }
    const saved = performSave();
    if (saved) {
      onOpenAiForNote(saved.id);
    }
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const charCount = content.length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Action Toolbar (pinned at top on desktop scroll) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/95 pb-4 lg:sticky lg:top-16 lg:z-10 lg:pt-2 lg:backdrop-blur-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Quay lại</span>
          </button>

          <div className="text-xs text-slate-500">
            {saveStatus === 'saving' ? (
              <span>Đang lưu...</span>
            ) : isDirty ? (
              <span className="font-medium text-amber-700">Chưa lưu thay đổi</span>
            ) : note ? (
              <span>
                Đã lưu · <span className="font-mono tabular-nums">{formatDateTimeVi(note.updatedAt)}</span>
              </span>
            ) : (
              <span>Bản nháp mới</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {note && !note.isTrashed && (
            <>
              <button
                type="button"
                onClick={() => onTogglePin(note.id)}
                title={note.isPinned ? 'Bỏ ghim' : 'Ghim ghi chú'}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  note.isPinned
                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{note.isPinned ? 'Đã ghim' : 'Ghim'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleFavorite(note.id)}
                title={note.isFavorite ? 'Bỏ yêu thích' : 'Yêu thích'}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  note.isFavorite
                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Star
                  className="h-3.5 w-3.5"
                  fill={note.isFavorite ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
                <span>{note.isFavorite ? 'Yêu thích' : 'Thích'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleArchive(note.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {note.isArchived ? (
                  <>
                    <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mở lại</span>
                  </>
                ) : (
                  <>
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Lưu trữ</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onTrashNote(note.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:border-red-200 hover:bg-red-50 whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xóa</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleRouteByHashtags}
            title="Phân vùng và chuyển ghi chú sang vùng hợp lý theo #hashtags"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-700 whitespace-nowrap shrink-0"
          >
            <Hash className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            <span>Phân vùng #hashtag</span>
          </button>

          <button
            type="button"
            onClick={handleAiShortcut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Phân tích AI</span>
          </button>

          <button
            type="button"
            onClick={performSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Lưu ghi chú</span>
          </button>
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {validationError}
        </div>
      )}

      {/* Main Editor Surface */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
        {/* Title */}
        <div>
          <label htmlFor="note-title" className="block text-xs font-semibold text-slate-500">
            Tiêu đề ghi chú
          </label>
          <input
            id="note-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setIsDirty(true);
              setValidationError(null);
            }}
            placeholder="Nhập tiêu đề rõ ràng, dễ nhớ..."
            className="mt-1.5 w-full border-b border-slate-200 pb-2 font-display text-xl font-bold text-slate-900 placeholder:text-slate-300 focus:border-blue-600 focus:outline-none sm:text-2xl"
          />
        </div>

        {/* Category & Tags */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="note-category" className="block text-xs font-semibold text-slate-500">
                Vùng lưu trữ / Danh mục
              </label>
              <button
                type="button"
                onClick={() => setCustomCategoryMode((v) => !v)}
                className="text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                {customCategoryMode ? 'Chọn vùng có sẵn' : '+ Vùng mới'}
              </button>
            </div>
            {customCategoryMode ? (
              <input
                id="note-category"
                type="text"
                value={customCategoryInput}
                onChange={(e) => {
                  setCustomCategoryInput(e.target.value);
                  setIsDirty(true);
                }}
                placeholder="Nhập tên danh mục mới..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            ) : (
              <select
                id="note-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setIsDirty(true);
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="note-tag-input" className="block text-xs font-semibold text-slate-500">
                Từ khóa (Tags / #Hashtags)
              </label>
              <button
                type="button"
                onClick={handleRouteByHashtags}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Phân vùng theo #tag</span>
              </button>
            </div>
            <div className="mt-1.5 flex gap-2">
              <input
                ref={tagInputRef}
                id="note-tag-input"
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="Nhập tag rồi nhấn Enter..."
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Thêm tag
              </button>
            </div>
            {tags.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                {tags.map((tag) => (
                  <span key={tag} className="inline-flex items-center gap-1">
                    <span className="font-mono text-slate-700">#{tag}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                      aria-label={`Xóa tag ${tag}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Live Region Suggestion from Hashtags */}
        {liveSuggestedMatch && !manualRulePrompt && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-slate-800">
            <span>
              Gợi ý phân vùng: phát hiện{' '}
              <span className="font-mono font-semibold text-blue-700">#{liveSuggestedMatch.matchedTag}</span>{' '}
              phù hợp với vùng <span className="font-semibold text-slate-900">{liveSuggestedMatch.region}</span>.
            </span>
            <button
              type="button"
              onClick={handleRouteByHashtags}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <span>Chuyển sang {liveSuggestedMatch.region}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Manual Hashtag-to-Region Mapper when no rule exists yet */}
        {manualRulePrompt && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3.5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="text-xs text-slate-700">
                <p className="font-semibold text-slate-900">
                  Chưa có quy tắc phân vùng tự động cho{' '}
                  <span className="font-mono text-blue-700">#{manualRulePrompt.tag}</span>
                </p>
                <p className="mt-0.5 text-slate-600">
                  Chọn vùng phù hợp để chuyển ghi chú này ngay và ghi nhớ quy tắc cho các lần sau.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualRulePrompt(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                aria-label="Đóng gợi ý phân vùng"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={manualRulePrompt.targetRegion}
                onChange={(e) =>
                  setManualRulePrompt((prev) =>
                    prev ? { ...prev, targetRegion: e.target.value } : null
                  )
                }
                aria-label="Chọn vùng đích cho hashtag"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={manualRulePrompt.saveRule}
                  onChange={(e) =>
                    setManualRulePrompt((prev) =>
                      prev ? { ...prev, saveRule: e.target.checked } : null
                    )
                  }
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Ghi nhớ quy tắc cho #{manualRulePrompt.tag}</span>
              </label>

              <div className="flex flex-wrap items-center gap-2 ml-auto">
                {onCreateRegion && (
                  <button
                    type="button"
                    onClick={handleCreateRegionFromTag}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                  >
                    Tạo vùng mới theo tag
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleConfirmManualRuleRoute}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                >
                  <span>Chuyển vùng ngay</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Route Info / Empty Guidance Notice */}
        {routeNotice && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700"
          >
            <span>{routeNotice.message}</span>
            <button
              type="button"
              onClick={() => setRouteNotice(null)}
              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              aria-label="Đóng thông báo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {autoMoveFeedback && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                Đã gắn <span className="font-mono font-semibold">#{autoMoveFeedback.tag}</span> và chuyển thành công từ vùng{' '}
                <span className="font-semibold">{autoMoveFeedback.fromRegion}</span> sang vùng{' '}
                <span className="font-semibold">{autoMoveFeedback.toRegion}</span>.
              </span>
            </span>
            <div className="flex items-center gap-2">
              {autoMoveFeedback.needsSave && (title.trim() || content.trim()) && (
                <button
                  type="button"
                  onClick={performSave}
                  className="rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  Lưu ngay
                </button>
              )}
              <button
                type="button"
                onClick={() => setAutoMoveFeedback(null)}
                className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
                aria-label="Đóng thông báo chuyển vùng"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Saved AI Summary if available */}
        {aiSummary && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                Tóm tắt từ Trợ lý AI
              </span>
              <button
                type="button"
                onClick={() => {
                  setAiSummary(undefined);
                  setIsDirty(true);
                }}
                className="text-xs text-slate-500 hover:text-red-600"
              >
                Xóa tóm tắt
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 whitespace-pre-line">{aiSummary}</p>
          </div>
        )}

        {/* Content */}
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="note-content" className="block text-xs font-semibold text-slate-500">
              Nội dung ghi chú
            </label>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {wordCount} từ · {charCount} ký tự
            </span>
          </div>
          <textarea
            id="note-content"
            rows={12}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setIsDirty(true);
              setValidationError(null);
            }}
            placeholder="Viết nội dung ghi chú, kiến thức học tập, ý tưởng hoặc kế hoạch công việc của bạn..."
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50/50 p-4 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        {/* Tasks Checklist */}
        <div className="border-t border-slate-200 pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Danh sách công việc đính kèm ({tasks.filter((t) => t.completed).length}/{tasks.length})
            </h3>
          </div>

          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={newTaskInput}
              onChange={(e) => setNewTaskInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTask();
                }
              }}
              placeholder="Thêm đầu việc cần làm..."
              aria-label="Thêm đầu việc mới"
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddTask}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm việc</span>
            </button>
          </div>

          {tasks.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">
              Chưa có công việc nào. Bạn có thể tự thêm hoặc dùng Trợ lý AI để trích xuất tự động từ nội dung ghi chú.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {tasks.map((task) => (
                <li key={task.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => handleToggleTask(task.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                        task.completed
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {task.completed && <Check className="h-3 w-3" />}
                    </span>
                    <span
                      className={`text-sm ${
                        task.completed ? 'text-slate-400 line-through' : 'text-slate-800'
                      }`}
                    >
                      {task.text}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveTask(task.id)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                    aria-label="Xóa đầu việc"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Metadata footer for existing note */}
        {note && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-400">
            <span>
              Ngày tạo: <span className="font-mono tabular-nums">{formatDateTimeVi(note.createdAt)}</span>
            </span>
            <span>
              Cập nhật lần cuối: <span className="font-mono tabular-nums">{formatDateTimeVi(note.updatedAt)}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
