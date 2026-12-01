import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  FileText,
  Heading,
  ListChecks,
  Loader2,
  Pencil,
  RotateCcw,
  Search,
  Sparkles,
  Tags,
  X,
} from 'lucide-react';
import type {
  AiActionType,
  AiCategorizeResult,
  AiExtractTasksResult,
  AiSmartTitleResult,
  AiSummarizeResult,
  Note,
} from '../types/note';
import {
  analyzeNoteWithAi,
  semanticMatchNotesWithAi,
  type SemanticMatchItem,
} from '../utils/aiClient';
import { formatDateVi, normalizeVietnamese } from '../utils/storage';

interface AiAssistantViewProps {
  notes: Note[];
  allCategories: string[];
  initialNoteId: string | null;
  cameFromEditorNoteId: string | null;
  canGoBack: boolean;
  backLabel?: string;
  onBack: () => void;
  onApplySummary: (noteId: string, summary: string, mode: 'meta' | 'append') => void;
  onApplyTitle: (noteId: string, newTitle: string) => void;
  onApplyCategorization: (noteId: string, category: string, tags: string[]) => void;
  onApplyTasks: (noteId: string, taskTexts: string[]) => void;
  onOpenNote: (noteId: string) => void;
}

export function AiAssistantView({
  notes,
  allCategories,
  initialNoteId,
  cameFromEditorNoteId,
  canGoBack,
  backLabel,
  onBack,
  onApplySummary,
  onApplyTitle,
  onApplyCategorization,
  onApplyTasks,
  onOpenNote,
}: AiAssistantViewProps) {
  const eligibleNotes = useMemo(() => notes.filter((n) => !n.isTrashed), [notes]);

  const [selectedNoteId, setSelectedNoteId] = useState<string>(() => {
    if (initialNoteId && eligibleNotes.some((n) => n.id === initialNoteId)) {
      return initialNoteId;
    }
    return eligibleNotes[0]?.id ?? '';
  });

  // Sync only when initialNoteId explicitly changes (avoid snapping back when notes mutate)
  useEffect(() => {
    if (initialNoteId && eligibleNotes.some((n) => n.id === initialNoteId)) {
      setSelectedNoteId(initialNoteId);
    }
  }, [initialNoteId]);

  // Fallback if currently selected note was deleted
  useEffect(() => {
    if (selectedNoteId && !eligibleNotes.some((n) => n.id === selectedNoteId)) {
      setSelectedNoteId(eligibleNotes[0]?.id ?? '');
    } else if (!selectedNoteId && eligibleNotes.length > 0) {
      setSelectedNoteId(eligibleNotes[0].id);
    }
  }, [eligibleNotes, selectedNoteId]);

  // Filter & semantic search state for picking a note/topic
  const [topicQuery, setTopicQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterTag, setFilterTag] = useState('all');
  const [semanticLoading, setSemanticLoading] = useState(false);
  const [semanticError, setSemanticError] = useState<string | null>(null);
  const [semanticMatches, setSemanticMatches] = useState<SemanticMatchItem[] | null>(null);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const n of eligibleNotes) {
      for (const t of n.tags) {
        set.add(t);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [eligibleNotes]);

  // Reset semantic ranking if user clears or edits query
  const handleTopicQueryChange = (val: string) => {
    setTopicQuery(val);
    if (semanticMatches !== null) {
      setSemanticMatches(null);
    }
    setSemanticError(null);
  };

  const handleRunSemanticSearch = async () => {
    const trimmed = topicQuery.trim();
    if (trimmed.length < 2) {
      setSemanticError('Vui lòng nhập ít nhất 2 ký tự để tìm theo ý nghĩa.');
      return;
    }

    setSemanticError(null);
    setSemanticLoading(true);

    try {
      const pool = eligibleNotes.filter((n) => {
        if (filterCategory !== 'all' && n.category !== filterCategory) return false;
        if (filterTag !== 'all' && !n.tags.includes(filterTag)) return false;
        return true;
      });

      const matches = await semanticMatchNotesWithAi(
        trimmed,
        pool.map((n) => ({
          id: n.id,
          title: n.title,
          category: n.category,
          tags: n.tags,
          excerpt: n.content.slice(0, 240),
        }))
      );

      setSemanticMatches(matches);
      if (matches.length > 0) {
        setSelectedNoteId(matches[0].id);
      }
    } catch (err) {
      setSemanticError(
        err instanceof Error ? err.message : 'Không thể tìm theo ý nghĩa vào lúc này.'
      );
    } finally {
      setSemanticLoading(false);
    }
  };

  const semanticReasonMap = useMemo(() => {
    const map = new Map<string, { rank: number; reason: string }>();
    if (semanticMatches) {
      semanticMatches.forEach((m, idx) => {
        map.set(m.id, { rank: idx, reason: m.reason });
      });
    }
    return map;
  }, [semanticMatches]);

  const filteredNotes = useMemo(() => {
    const base = eligibleNotes.filter((n) => {
      if (filterCategory !== 'all' && n.category !== filterCategory) return false;
      if (filterTag !== 'all' && !n.tags.includes(filterTag)) return false;
      return true;
    });

    if (semanticMatches !== null) {
      return base
        .filter((n) => semanticReasonMap.has(n.id))
        .sort((a, b) => (semanticReasonMap.get(a.id)?.rank ?? 999) - (semanticReasonMap.get(b.id)?.rank ?? 999));
    }

    const qNorm = normalizeVietnamese(topicQuery.trim());
    if (!qNorm) {
      return [...base].sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
    }

    const tokens = qNorm.split(/\s+/).filter(Boolean);
    return base
      .map((note) => {
        const titleNorm = normalizeVietnamese(note.title);
        const catNorm = normalizeVietnamese(note.category);
        const tagsNorm = normalizeVietnamese(note.tags.join(' '));
        const contentNorm = normalizeVietnamese(note.content);

        let score = 0;
        if (titleNorm.includes(qNorm)) score += 6;
        if (catNorm.includes(qNorm) || tagsNorm.includes(qNorm)) score += 4;
        if (contentNorm.includes(qNorm)) score += 3;

        for (const tk of tokens) {
          if (titleNorm.includes(tk)) score += 2;
          if (tagsNorm.includes(tk) || catNorm.includes(tk)) score += 1.5;
          if (contentNorm.includes(tk)) score += 1;
        }
        return { note, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.note);
  }, [eligibleNotes, filterCategory, filterTag, topicQuery, semanticMatches, semanticReasonMap]);

  const selectedNote = eligibleNotes.find((n) => n.id === selectedNoteId) ?? null;

  const [loadingAction, setLoadingAction] = useState<AiActionType | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [summaryResult, setSummaryResult] = useState<AiSummarizeResult | null>(null);
  const [titlesResult, setTitlesResult] = useState<AiSmartTitleResult | null>(null);
  const [categorizeResult, setCategorizeResult] = useState<AiCategorizeResult | null>(null);
  const [tasksResult, setTasksResult] = useState<AiExtractTasksResult | null>(null);
  const [selectedExtractedTasks, setSelectedExtractedTasks] = useState<Record<number, boolean>>({});

  // Clear stale AI results when switching notes
  useEffect(() => {
    setSummaryResult(null);
    setTitlesResult(null);
    setCategorizeResult(null);
    setTasksResult(null);
    setSelectedExtractedTasks({});
    setErrorMessage(null);
  }, [selectedNoteId]);

  const runAction = async (action: AiActionType) => {
    if (!selectedNote) {
      setErrorMessage('Vui lòng chọn một ghi chú để phân tích.');
      return;
    }
    if (!selectedNote.content || selectedNote.content.trim().length < 10) {
      setErrorMessage('Nội dung ghi chú đang trống hoặc quá ngắn (cần tối thiểu 10 ký tự) để AI phân tích.');
      return;
    }

    setErrorMessage(null);
    setLoadingAction(action);

    try {
      const result = await analyzeNoteWithAi({
        action,
        title: selectedNote.title,
        content: selectedNote.content,
        existingCategories: allCategories,
      });

      if (result.action === 'summarize') {
        setSummaryResult(result.data);
      } else if (result.action === 'smart-title') {
        setTitlesResult(result.data);
      } else if (result.action === 'categorize') {
        setCategorizeResult(result.data);
      } else if (result.action === 'extract-tasks') {
        setTasksResult(result.data);
        const initialChecked: Record<number, boolean> = {};
        result.data.tasks.forEach((_, idx) => {
          initialChecked[idx] = true;
        });
        setSelectedExtractedTasks(initialChecked);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Đã xảy ra lỗi khi gọi Gemini AI.');
    } finally {
      setLoadingAction(null);
    }
  };

  const formattedSummaryText = summaryResult
    ? [
        summaryResult.summary,
        ...(summaryResult.keyPoints?.length
          ? ['', ...summaryResult.keyPoints.map((pt) => `- ${pt}`)]
          : []),
      ].join('\n')
    : '';

  const hasFilterActive =
    topicQuery.trim().length > 0 ||
    filterCategory !== 'all' ||
    filterTag !== 'all' ||
    semanticMatches !== null;

  const resetPickerFilters = () => {
    setTopicQuery('');
    setFilterCategory('all');
    setFilterTag('all');
    setSemanticMatches(null);
    setSemanticError(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            {canGoBack && (
              <button
                type="button"
                onClick={onBack}
                title={backLabel || 'Quay lại trang trước'}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{cameFromEditorNoteId ? 'Quay lại chỉnh sửa' : 'Quay lại'}</span>
              </button>
            )}
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Trợ lý AI NoteFlow</h2>
          </div>
          <p className="mt-1.5 text-sm text-slate-600">
            Lọc theo chủ đề, tìm ghi chú theo từ khóa hoặc ý nghĩa rồi chọn công cụ Gemini AI. Hệ thống chỉ áp dụng khi bạn xác nhận, không tự ý ghi đè nội dung gốc.
          </p>
        </div>

        {selectedNote && (
          <button
            type="button"
            onClick={() => onOpenNote(selectedNote.id)}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-700 whitespace-nowrap shrink-0 sm:self-auto"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chỉnh sửa ghi chú đang chọn</span>
          </button>
        )}
      </div>

      {eligibleNotes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <FileText className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">Chưa có ghi chú khả dụng</h3>
          <p className="mt-1 text-sm text-slate-500">
            Hãy tạo ít nhất một ghi chú trước khi sử dụng Trợ lý AI.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Panel: Topic Filter, Semantic Search & Note Picker */}
          <section className="space-y-4 lg:col-span-5" aria-label="Lọc và chọn ghi chú phân tích">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">Chọn chủ đề & ghi chú</h3>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {filteredNotes.length}/{eligibleNotes.length} ghi chú
                </span>
              </div>

              {/* Keyword / Semantic Search */}
              <div className="space-y-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={topicQuery}
                    onChange={(e) => handleTopicQueryChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && topicQuery.trim().length >= 2) {
                        e.preventDefault();
                        handleRunSemanticSearch();
                      }
                    }}
                    placeholder="Tìm theo từ khóa, nội dung hoặc ý nghĩa..."
                    aria-label="Tìm kiếm ghi chú cho Trợ lý AI"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-8 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                  {topicQuery && (
                    <button
                      type="button"
                      onClick={() => handleTopicQueryChange('')}
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                      aria-label="Xóa từ khóa"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Category & Tag Filters + Semantic AI Search Button */}
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={filterCategory}
                    onChange={(e) => {
                      setFilterCategory(e.target.value);
                      setSemanticMatches(null);
                    }}
                    aria-label="Lọc theo chủ đề"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                  >
                    <option value="all">Tất cả chủ đề</option>
                    {allCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  <select
                    value={filterTag}
                    onChange={(e) => {
                      setFilterTag(e.target.value);
                      setSemanticMatches(null);
                    }}
                    aria-label="Lọc theo từ khóa tag"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                  >
                    <option value="all">Tất cả tags</option>
                    {availableTags.map((tag) => (
                      <option key={tag} value={tag}>
                        #{tag}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={semanticLoading || topicQuery.trim().length < 2}
                    onClick={handleRunSemanticSearch}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                  >
                    {semanticLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{semanticLoading ? 'Đang tìm theo ý nghĩa...' : 'Tìm theo ý nghĩa (AI)'}</span>
                  </button>

                  {hasFilterActive && (
                    <button
                      type="button"
                      onClick={resetPickerFilters}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Đặt lại</span>
                    </button>
                  )}
                </div>

                {semanticError && (
                  <p className="text-xs text-red-600" role="alert">
                    {semanticError}
                  </p>
                )}
                {semanticMatches !== null && (
                  <p className="text-xs text-blue-700">
                    Đang hiển thị kết quả xếp hạng theo ý nghĩa cho “{topicQuery.trim()}”.
                  </p>
                )}
              </div>

              {/* Scrollable Note List */}
              {filteredNotes.length === 0 ? (
                <div className="rounded-lg border border-slate-100 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                  Không tìm thấy ghi chú nào khớp với bộ lọc hiện tại.
                </div>
              ) : (
                <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                  {filteredNotes.map((note) => {
                    const isSelected = note.id === selectedNoteId;
                    const matchInfo = semanticReasonMap.get(note.id);
                    return (
                      <li key={note.id}>
                        <button
                          type="button"
                          disabled={loadingAction !== null}
                          onClick={() => setSelectedNoteId(note.id)}
                          className={`w-full px-3.5 py-2.5 text-left transition-colors disabled:opacity-60 ${
                            isSelected ? 'bg-blue-50/90' : 'bg-white hover:bg-slate-50'
                          }`}
                        >
                          <p
                            className={`truncate text-sm font-medium ${
                              isSelected ? 'text-blue-700' : 'text-slate-900'
                            }`}
                          >
                            {note.title}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            <span className="font-medium text-slate-700">{note.category}</span>
                            {note.tags.length > 0 && ` · ${note.tags.slice(0, 3).map((t) => `#${t}`).join(' ')}`}
                          </p>
                          {matchInfo && (
                            <p className="mt-1 text-xs text-blue-600">{matchInfo.reason}</p>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Selected Note Preview */}
              {selectedNote && (
                <div className="border-t border-slate-100 pt-4">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-slate-900">{selectedNote.title}</h4>
                    <button
                      type="button"
                      onClick={() => onOpenNote(selectedNote.id)}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>Quay lại sửa</span>
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {selectedNote.category} ·{' '}
                    <span className="font-mono tabular-nums">{formatDateVi(selectedNote.updatedAt)}</span>
                    {selectedNote.tags.length > 0 &&
                      ` · ${selectedNote.tags.map((t) => `#${t}`).join(' ')}`}
                  </p>
                  <div className="mt-2.5 max-h-52 overflow-y-auto rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                    {selectedNote.content || '(Ghi chú chưa có nội dung)'}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Right Panel: 4 AI Tools */}
          <section className="space-y-4 lg:col-span-7" aria-label="Công cụ Gemini AI">
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <div className="flex-1">
                  <p className="font-medium">Không thể hoàn thành yêu cầu AI</p>
                  <p className="mt-0.5 text-red-700">{errorMessage}</p>
                </div>
              </div>
            )}

            {/* 1. Summarize */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">1. Tóm tắt nội dung (Summarize)</h3>
                    <p className="text-xs text-slate-500">Tạo đoạn tóm tắt và các ý chính nổi bật.</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loadingAction !== null || !selectedNote}
                  onClick={() => runAction('summarize')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
                >
                  {loadingAction === 'summarize' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{loadingAction === 'summarize' ? 'Đang tóm tắt...' : 'Tóm tắt ngay'}</span>
                </button>
              </div>

              {summaryResult && selectedNote && (
                <div className="mt-4 border-t border-slate-100 pt-4 space-y-3">
                  <p className="text-sm leading-relaxed text-slate-800">{summaryResult.summary}</p>
                  {summaryResult.keyPoints && summaryResult.keyPoints.length > 0 && (
                    <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                      {summaryResult.keyPoints.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onApplySummary(selectedNote.id, formattedSummaryText, 'meta');
                        setSummaryResult(null);
                      }}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      Lưu vào mục Tóm tắt AI
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onApplySummary(selectedNote.id, formattedSummaryText, 'append');
                        setSummaryResult(null);
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Chèn vào cuối ghi chú
                    </button>
                    <button
                      type="button"
                      onClick={() => setSummaryResult(null)}
                      className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100"
                    >
                      Bỏ qua
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Smart Title */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Heading className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">2. Đề xuất tiêu đề (Smart Title)</h3>
                    <p className="text-xs text-slate-500">Gợi ý 3 phương án tiêu đề ngắn gọn, sát nội dung.</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loadingAction !== null || !selectedNote}
                  onClick={() => runAction('smart-title')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
                >
                  {loadingAction === 'smart-title' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{loadingAction === 'smart-title' ? 'Đang phân tích...' : 'Đề xuất 3 tiêu đề'}</span>
                </button>
              </div>

              {titlesResult && selectedNote && (
                <div className="mt-4 border-t border-slate-100 pt-4 space-y-2.5">
                  {titlesResult.titles.map((titleOption, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                    >
                      <span className="text-sm font-medium text-slate-900">{titleOption}</span>
                      <button
                        type="button"
                        onClick={() => {
                          onApplyTitle(selectedNote.id, titleOption);
                          setTitlesResult(null);
                        }}
                        className="rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                      >
                        Áp dụng tiêu đề
                      </button>
                    </div>
                  ))}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setTitlesResult(null)}
                      className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100"
                    >
                      Bỏ qua tất cả
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Smart Categorization */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Tags className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      3. Phân loại thông minh (Smart Categorization)
                    </h3>
                    <p className="text-xs text-slate-500">Đề xuất 1 danh mục và tối đa 5 Tags phù hợp.</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loadingAction !== null || !selectedNote}
                  onClick={() => runAction('categorize')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
                >
                  {loadingAction === 'categorize' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{loadingAction === 'categorize' ? 'Đang phân loại...' : 'Gợi ý phân loại'}</span>
                </button>
              </div>

              {categorizeResult && selectedNote && (
                <div className="mt-4 border-t border-slate-100 pt-4 space-y-3">
                  <div className="text-sm text-slate-700">
                    <span className="text-xs font-medium text-slate-500">Danh mục đề xuất: </span>
                    <span className="font-semibold text-slate-900">{categorizeResult.category}</span>
                  </div>
                  <div className="text-sm text-slate-700">
                    <span className="text-xs font-medium text-slate-500">Tags đề xuất: </span>
                    <span className="font-mono text-xs text-slate-800">
                      {categorizeResult.tags.length > 0
                        ? categorizeResult.tags.map((t) => `#${t}`).join(' · ')
                        : 'Không có tag bổ sung'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onApplyCategorization(
                          selectedNote.id,
                          categorizeResult.category,
                          categorizeResult.tags
                        );
                        setCategorizeResult(null);
                      }}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      Áp dụng danh mục & Tags
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategorizeResult(null)}
                      className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100"
                    >
                      Bỏ qua
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 4. Extract Tasks */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ListChecks className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      4. Trích xuất công việc (Extract Tasks)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Chuyển các hành động, mục tiêu trong ghi chú thành danh sách việc cần làm.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loadingAction !== null || !selectedNote}
                  onClick={() => runAction('extract-tasks')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
                >
                  {loadingAction === 'extract-tasks' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{loadingAction === 'extract-tasks' ? 'Đang trích xuất...' : 'Trích xuất công việc'}</span>
                </button>
              </div>

              {tasksResult && selectedNote && (
                <div className="mt-4 border-t border-slate-100 pt-4 space-y-3">
                  {tasksResult.tasks.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      Không tìm thấy công việc hoặc hành động cụ thể nào trong ghi chú này.
                    </p>
                  ) : (
                    <>
                      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                        {tasksResult.tasks.map((taskText, idx) => {
                          const checked = Boolean(selectedExtractedTasks[idx]);
                          return (
                            <li key={idx}>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedExtractedTasks((prev) => ({
                                    ...prev,
                                    [idx]: !checked,
                                  }))
                                }
                                className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50"
                              >
                                <span
                                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                    checked
                                      ? 'border-blue-600 bg-blue-600 text-white'
                                      : 'border-slate-300 bg-white'
                                  }`}
                                >
                                  {checked && <Check className="h-3 w-3" />}
                                </span>
                                <span className="text-sm text-slate-800">{taskText}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            const chosen = tasksResult.tasks.filter(
                              (_, idx) => selectedExtractedTasks[idx]
                            );
                            if (chosen.length > 0) {
                              onApplyTasks(selectedNote.id, chosen);
                            }
                            setTasksResult(null);
                          }}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                        >
                          Thêm vào công việc của ghi chú
                        </button>
                        <button
                          type="button"
                          onClick={() => setTasksResult(null)}
                          className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100"
                        >
                          Bỏ qua
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
