import { useEffect, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FileText,
  FolderPlus,
  Hash,
  LayoutGrid,
  List,
  Pin,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { HashtagMoveNotice, HashtagRule, Note, SortOption, ViewMode } from '../types/note';
import { formatDateVi, getRegionDomId } from '../utils/storage';
import { RegionOutlineDock, type OutlineRegionItem } from './RegionOutlineDock';

interface NotesListViewProps {
  title: string;
  subtitle: string;
  notes: Note[];
  regions: string[];
  allTags: string[];
  selectedCategory: string;
  selectedTag: string;
  sortBy: SortOption;
  viewMode: ViewMode;
  searchQuery: string;
  isPinnedSection?: boolean;
  isLoading?: boolean;
  canGoBack: boolean;
  backLabel?: string;
  onBack: () => void;
  autoRouteByHashtag: boolean;
  hashtagRules: HashtagRule[];
  lastHashtagMove: HashtagMoveNotice | null;
  onDismissHashtagMove: () => void;
  onCategoryChange: (category: string) => void;
  onTagChange: (tag: string) => void;
  onSortChange: (sort: SortOption) => void;
  onViewModeChange: (mode: ViewMode) => void;
  onResetFilters: () => void;
  onOpenNote: (noteId: string) => void;
  onCreateNote: () => void;
  onCreateNoteInRegion: (regionName: string) => void;
  onCreateRegion: (name: string) => { ok: boolean; error?: string };
  onDeleteRegion: (name: string) => void;
  onMoveNoteToRegion: (noteId: string, targetRegion: string) => void;
  onQuickAddHashtag: (noteId: string, rawTag: string) => void;
  onToggleAutoRoute: (enabled: boolean) => void;
  onRunBatchHashtagRoute: () => void;
  onAddHashtagRule: (tag: string, region: string) => void;
  onRemoveHashtagRule: (tag: string) => void;
  onTogglePin: (noteId: string) => void;
  onToggleFavorite: (noteId: string) => void;
  onArchiveNote: (noteId: string) => void;
  onTrashNote: (noteId: string) => void;
}

export function NotesListView({
  title,
  subtitle,
  notes,
  regions,
  allTags,
  selectedCategory,
  selectedTag,
  sortBy,
  viewMode,
  searchQuery,
  isPinnedSection = false,
  isLoading = false,
  canGoBack,
  backLabel,
  onBack,
  autoRouteByHashtag,
  hashtagRules,
  lastHashtagMove,
  onDismissHashtagMove,
  onCategoryChange,
  onTagChange,
  onSortChange,
  onViewModeChange,
  onResetFilters,
  onOpenNote,
  onCreateNote,
  onCreateNoteInRegion,
  onCreateRegion,
  onDeleteRegion,
  onMoveNoteToRegion,
  onQuickAddHashtag,
  onToggleAutoRoute,
  onRunBatchHashtagRoute,
  onAddHashtagRule,
  onRemoveHashtagRule,
  onTogglePin,
  onToggleFavorite,
  onArchiveNote,
  onTrashNote,
}: NotesListViewProps) {
  const [activeRegionJump, setActiveRegionJump] = useState<string>('');
  const [highlightedNoteId, setHighlightedNoteId] = useState<string | null>(null);
  const [collapsedRegions, setCollapsedRegions] = useState<Record<string, boolean>>({});
  const [creatingRegion, setCreatingRegion] = useState(false);
  const [newRegionName, setNewRegionName] = useState('');
  const [regionError, setRegionError] = useState<string | null>(null);

  const [addingTagNoteId, setAddingTagNoteId] = useState<string | null>(null);
  const [quickTagInput, setQuickTagInput] = useState('');

  const hasActiveFilter =
    selectedCategory !== 'all' || selectedTag !== 'all' || searchQuery.trim().length > 0;

  const pinnedNotes = !isPinnedSection ? notes.filter((n) => n.isPinned) : [];

  // Build ordered list of regions to display
  const regionNamesInNotes = Array.from(new Set(notes.map((n) => n.category)));
  const orderedRegions = Array.from(new Set([...regions, ...regionNamesInNotes]));

  const visibleRegions =
    selectedCategory !== 'all'
      ? orderedRegions.filter((r) => r === selectedCategory)
      : orderedRegions;

  const groupedNotesByRegion = visibleRegions.map((regionName) => {
    const items = notes.filter((n) => n.category === regionName);
    return { regionName, items };
  });

  // Hide completely empty regions ONLY when user is actively searching/filtering by tag or inside pinned/favorites
  const displayRegions =
    searchQuery.trim() || selectedTag !== 'all' || isPinnedSection
      ? groupedNotesByRegion.filter((g) => g.items.length > 0)
      : groupedNotesByRegion;

  const scrollToRegion = (domId: string, regionKey: string) => {
    setActiveRegionJump(regionKey);
    setCollapsedRegions((prev) => ({ ...prev, [regionKey]: false }));

    const performScroll = () => {
      const el = document.getElementById(domId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    if (selectedCategory !== 'all' && regionKey !== selectedCategory && regionKey !== '__pinned__') {
      onCategoryChange('all');
      window.setTimeout(performScroll, 60);
    } else {
      window.setTimeout(performScroll, 20);
    }
  };

  useEffect(() => {
    if (!activeRegionJump) return;
    const timer = window.setTimeout(() => setActiveRegionJump(''), 2200);
    return () => window.clearTimeout(timer);
  }, [activeRegionJump]);

  useEffect(() => {
    if (!highlightedNoteId) return;
    const timer = window.setTimeout(() => setHighlightedNoteId(null), 3200);
    return () => window.clearTimeout(timer);
  }, [highlightedNoteId]);

  const jumpToMovedTarget = (regionName: string, noteId?: string) => {
    if (noteId) {
      setHighlightedNoteId(noteId);
    }
    scrollToRegion(getRegionDomId(regionName), regionName);
  };

  const handleToggleCollapse = (regionKey: string) => {
    setCollapsedRegions((prev) => ({ ...prev, [regionKey]: !prev[regionKey] }));
  };

  const allCollapsed =
    displayRegions.length > 0 && displayRegions.every((r) => Boolean(collapsedRegions[r.regionName]));

  const handleToggleAllCollapse = () => {
    const nextState = !allCollapsed;
    const updated: Record<string, boolean> = {};
    displayRegions.forEach((r) => {
      updated[r.regionName] = nextState;
    });
    if (pinnedNotes.length > 0) {
      updated['__pinned__'] = nextState;
    }
    setCollapsedRegions(updated);
  };

  const handleSubmitNewRegion = () => {
    const res = onCreateRegion(newRegionName);
    if (!res.ok) {
      setRegionError(res.error ?? 'Không thể tạo vùng mới.');
      return;
    }
    const createdName = newRegionName.trim();
    setNewRegionName('');
    setRegionError(null);
    setCreatingRegion(false);
    scrollToRegion(getRegionDomId(createdName), createdName);
  };

  const handleSubmitQuickTag = (noteId: string) => {
    const clean = quickTagInput.replace(/^#/, '').trim();
    if (!clean) {
      setAddingTagNoteId(null);
      setQuickTagInput('');
      return;
    }
    onQuickAddHashtag(noteId, clean);
    setAddingTagNoteId(null);
    setQuickTagInput('');
  };

  // Items for floating Mục lục Dock
  const outlineItems: OutlineRegionItem[] = [
    ...(pinnedNotes.length > 0
      ? [
          {
            key: '__pinned__',
            domId: 'region-pinned',
            label: 'Đã ghim',
            count: pinnedNotes.length,
            isPinnedGroup: true,
          },
        ]
      : []),
    ...orderedRegions.map((reg) => ({
      key: reg,
      domId: getRegionDomId(reg),
      label: reg,
      count: notes.filter((n) => n.category === reg).length,
    })),
  ];

  const activeOutlineKey =
    activeRegionJump ||
    (selectedCategory !== 'all' ? selectedCategory : outlineItems[0]?.key ?? '');

  const renderNoteCard = (note: Note) => {
    const doneTasks = note.tasks.filter((t) => t.completed).length;
    const totalTasks = note.tasks.length;
    const isAddingTag = addingTagNoteId === note.id;

    const isMovedHere = highlightedNoteId === note.id;

    return (
      <article
        key={note.id}
        className={`group flex flex-col justify-between rounded-xl border bg-white p-5 transition-colors hover:border-slate-300 ${
          isMovedHere ? 'border-emerald-400 ring-2 ring-emerald-500/25' : 'border-slate-200'
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => onOpenNote(note.id)}
              className="text-left text-base font-semibold leading-snug text-slate-900 transition-colors group-hover:text-blue-600 line-clamp-2"
            >
              {note.title}
            </button>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => onTogglePin(note.id)}
                title={note.isPinned ? 'Bỏ ghim' : 'Ghim ghi chú'}
                aria-label={note.isPinned ? 'Bỏ ghim' : 'Ghim ghi chú'}
                className={`rounded-md p-1.5 transition-colors ${
                  note.isPinned
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'
                }`}
              >
                <Pin className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onToggleFavorite(note.id)}
                title={note.isFavorite ? 'Bỏ yêu thích' : 'Yêu thích'}
                aria-label={note.isFavorite ? 'Bỏ yêu thích' : 'Yêu thích'}
                className={`rounded-md p-1.5 transition-colors ${
                  note.isFavorite
                    ? 'bg-amber-50 text-amber-600'
                    : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'
                }`}
              >
                <Star className="h-3.5 w-3.5" fill={note.isFavorite ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>

          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">
            {note.content || 'Ghi chú chưa có nội dung.'}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
            {note.tags.length > 0 && (
              <span className="truncate">{note.tags.map((tag) => `#${tag}`).join(' · ')}</span>
            )}
            {!isAddingTag ? (
              <button
                type="button"
                onClick={() => {
                  setAddingTagNoteId(note.id);
                  setQuickTagInput('');
                }}
                className="inline-flex items-center gap-0.5 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
                title="Gắn hashtag để tự động chuyển vào vùng tương đồng"
              >
                <Hash className="h-3 w-3" aria-hidden="true" />
                <span>Gắn tag</span>
              </button>
            ) : (
              <div className="flex w-full items-center gap-1 pt-1">
                <input
                  type="text"
                  value={quickTagInput}
                  onChange={(e) => setQuickTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSubmitQuickTag(note.id);
                    } else if (e.key === 'Escape') {
                      setAddingTagNoteId(null);
                    }
                  }}
                  placeholder="#hashtag..."
                  autoFocus
                  className="min-w-0 flex-1 rounded border border-blue-400 bg-white px-2 py-1 text-xs text-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleSubmitQuickTag(note.id)}
                  className="rounded bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Gắn
                </button>
                <button
                  type="button"
                  onClick={() => setAddingTagNoteId(null)}
                  className="rounded p-1 text-slate-400 hover:text-slate-600"
                  aria-label="Hủy gắn hashtag"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
            {note.isPinned && (
              <>
                <span className="shrink-0 font-semibold text-blue-600">Đã ghim</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="shrink-0 font-mono tabular-nums">{formatDateVi(note.updatedAt)}</span>
            {totalTasks > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex shrink-0 items-center gap-1 font-mono tabular-nums">
                  <CheckSquare className="h-3 w-3" aria-hidden="true" />
                  {doneTasks}/{totalTasks}
                </span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {orderedRegions.length > 1 && (
              <select
                value={note.category}
                onChange={(e) => onMoveNoteToRegion(note.id, e.target.value)}
                aria-label={`Chuyển vùng cho ${note.title}`}
                title="Chuyển sang vùng khác"
                className="max-w-[110px] truncate rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-xs text-slate-600 hover:bg-white focus:border-blue-500 focus:outline-none"
              >
                {orderedRegions.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => onArchiveNote(note.id)}
              title="Lưu trữ ghi chú"
              aria-label="Lưu trữ ghi chú"
              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <Archive className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onTrashNote(note.id)}
              title="Chuyển vào thùng rác"
              aria-label="Chuyển vào thùng rác"
              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  const renderNoteRow = (note: Note) => {
    const isAddingTag = addingTagNoteId === note.id;
    const isMovedHere = highlightedNoteId === note.id;

    return (
      <div
        key={note.id}
        className={`flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center ${
          isMovedHere ? 'bg-emerald-50/50' : ''
        }`}
      >
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onOpenNote(note.id)}
            className="block max-w-full truncate text-left text-sm font-semibold text-slate-900 hover:text-blue-600"
          >
            {note.title}
          </button>
          <p className="mt-1 truncate text-xs text-slate-500">
            {note.isPinned && (
              <>
                <span className="font-semibold text-blue-600">Đã ghim</span>
                <span aria-hidden="true"> · </span>
              </>
            )}
            <span className="font-medium text-slate-700">{note.category}</span>
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums">Cập nhật {formatDateVi(note.updatedAt)}</span>
            {note.tags.length > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span>{note.tags.map((t) => `#${t}`).join(' ')}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {!isAddingTag ? (
            <button
              type="button"
              onClick={() => {
                setAddingTagNoteId(note.id);
                setQuickTagInput('');
              }}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 whitespace-nowrap"
            >
              <Hash className="h-3 w-3" aria-hidden="true" />
              <span>Gắn tag</span>
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={quickTagInput}
                onChange={(e) => setQuickTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSubmitQuickTag(note.id);
                  } else if (e.key === 'Escape') {
                    setAddingTagNoteId(null);
                  }
                }}
                placeholder="#tag..."
                autoFocus
                className="w-24 rounded border border-blue-400 bg-white px-2 py-1 text-xs focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleSubmitQuickTag(note.id)}
                className="rounded bg-blue-600 px-2 py-1 text-xs font-medium text-white"
              >
                Gắn
              </button>
            </div>
          )}

          {orderedRegions.length > 1 && (
            <select
              value={note.category}
              onChange={(e) => onMoveNoteToRegion(note.id, e.target.value)}
              aria-label={`Chuyển vùng cho ${note.title}`}
              className="max-w-[125px] truncate rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600 hover:bg-white focus:border-blue-500 focus:outline-none"
            >
              {orderedRegions.map((reg) => (
                <option key={reg} value={reg}>
                  {reg}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onTogglePin(note.id)}
            title={note.isPinned ? 'Bỏ ghim' : 'Ghim ghi chú'}
            aria-label={note.isPinned ? 'Bỏ ghim' : 'Ghim ghi chú'}
            className={`rounded-md p-2 transition-colors ${
              note.isPinned
                ? 'bg-blue-50 text-blue-600'
                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
            }`}
          >
            <Pin className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onToggleFavorite(note.id)}
            title={note.isFavorite ? 'Bỏ yêu thích' : 'Yêu thích'}
            aria-label={note.isFavorite ? 'Bỏ yêu thích' : 'Yêu thích'}
            className={`rounded-md p-2 transition-colors ${
              note.isFavorite
                ? 'bg-amber-50 text-amber-600'
                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
            }`}
          >
            <Star className="h-4 w-4" fill={note.isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={() => onArchiveNote(note.id)}
            title="Lưu trữ"
            aria-label="Lưu trữ"
            className="rounded-md p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <Archive className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onTrashNote(note.id)}
            title="Xóa vào thùng rác"
            aria-label="Xóa vào thùng rác"
            className="rounded-md p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 md:pr-14">
      {/* Page Title & Primary CTA */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            {canGoBack && (
              <button
                type="button"
                onClick={onBack}
                title={backLabel || 'Quay lại trang trước'}
                aria-label={backLabel || 'Quay lại trang trước'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h2>
          </div>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRunBatchHashtagRoute}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-700 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <span>Phân vùng theo #hashtags</span>
          </button>
          <button
            type="button"
            onClick={onCreateNote}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tạo ghi chú mới</span>
          </button>
        </div>
      </div>

      {/* Sticky Top Region Jump Buttons + Filter Toolbar */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 lg:sticky lg:top-16 lg:z-10 lg:shadow-xs">
        {/* Region Jump Buttons */}
        <div className="flex flex-wrap items-center gap-2" aria-label="Đi tới vùng ghi chú">
          <span className="text-xs font-semibold text-slate-500 whitespace-nowrap mr-1">
            Vùng ghi chú:
          </span>

          {selectedCategory !== 'all' && (
            <button
              type="button"
              onClick={() => onCategoryChange('all')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              Tất cả vùng
            </button>
          )}

          {pinnedNotes.length > 0 && (
            <button
              type="button"
              onClick={() => scrollToRegion('region-pinned', '__pinned__')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeRegionJump === '__pinned__'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
              }`}
            >
              <Pin className="h-3 w-3" aria-hidden="true" />
              <span>Đã ghim</span>
              <span className="font-mono tabular-nums opacity-80">({pinnedNotes.length})</span>
            </button>
          )}

          {orderedRegions.map((regionName) => {
            const count = notes.filter((n) => n.category === regionName).length;
            const isActive =
              activeRegionJump === regionName ||
              (selectedCategory !== 'all' && selectedCategory === regionName);
            return (
              <button
                key={regionName}
                type="button"
                onClick={() => scrollToRegion(getRegionDomId(regionName), regionName)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                }`}
              >
                <span>{regionName}</span>
                <span className="font-mono tabular-nums opacity-80">({count})</span>
              </button>
            );
          })}

          {!creatingRegion ? (
            <button
              type="button"
              onClick={() => {
                setCreatingRegion(true);
                setRegionError(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-blue-400 hover:text-blue-600 whitespace-nowrap shrink-0"
            >
              <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tạo vùng mới</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={newRegionName}
                onChange={(e) => {
                  setNewRegionName(e.target.value);
                  setRegionError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSubmitNewRegion();
                  } else if (e.key === 'Escape') {
                    setCreatingRegion(false);
                    setRegionError(null);
                  }
                }}
                placeholder="Tên vùng mới..."
                autoFocus
                className="w-40 rounded-lg border border-blue-400 bg-white px-2.5 py-1 text-xs text-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSubmitNewRegion}
                className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
              >
                Lưu vùng
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatingRegion(false);
                  setNewRegionName('');
                  setRegionError(null);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Hủy tạo vùng"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {regionError && (
          <p className="text-xs text-red-600" role="alert">
            {regionError}
          </p>
        )}

        {/* Filter, Sort & Collapse Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label htmlFor="filter-category" className="text-xs font-medium text-slate-500 whitespace-nowrap">
                Lọc vùng:
              </label>
              <select
                id="filter-category"
                value={selectedCategory}
                onChange={(e) => onCategoryChange(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
              >
                <option value="all">Tất cả vùng</option>
                {orderedRegions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="filter-tag" className="text-xs font-medium text-slate-500 whitespace-nowrap">
                Tag:
              </label>
              <select
                id="filter-tag"
                value={selectedTag}
                onChange={(e) => onTagChange(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
              >
                <option value="all">Tất cả tags</option>
                {allTags.map((tag) => (
                  <option key={tag} value={tag}>
                    #{tag}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="sort-notes" className="text-xs font-medium text-slate-500 whitespace-nowrap">
                Sắp xếp:
              </label>
              <select
                id="sort-notes"
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value as SortOption)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
              >
                <option value="updated-desc">Mới cập nhật</option>
                <option value="created-desc">Mới tạo nhất</option>
                <option value="created-asc">Cũ nhất trước</option>
                <option value="title-asc">Tiêu đề A-Z</option>
              </select>
            </div>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đặt lại</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {displayRegions.length > 0 && (
              <button
                type="button"
                onClick={handleToggleAllCollapse}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
              >
                {allCollapsed ? 'Mở rộng tất cả' : 'Thu gọn tất cả'}
              </button>
            )}
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {notes.length} ghi chú
            </span>
            <div className="flex items-center rounded-lg bg-slate-100 p-1" role="group" aria-label="Chế độ hiển thị">
              <button
                type="button"
                onClick={() => onViewModeChange('grid')}
                className={`rounded-md p-1.5 transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Dạng lưới"
                aria-label="Hiển thị dạng lưới"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('list')}
                className={`rounded-md p-1.5 transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Dạng danh sách"
                aria-label="Hiển thị dạng danh sách"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Explicit Hashtag Move Destination Banner */}
      {lastHashtagMove && lastHashtagMove.moves.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50/75 px-4 py-3 text-sm text-emerald-950"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-1.5">
                {lastHashtagMove.moves.length === 1 ? (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>
                      Đã gắn <span className="font-mono font-semibold">#{lastHashtagMove.moves[0].tag}</span> và chuyển thành công ghi chú{' '}
                      <span className="font-semibold">“{lastHashtagMove.moves[0].noteTitle}”</span> từ vùng{' '}
                      <span className="font-medium">{lastHashtagMove.moves[0].fromRegion}</span> sang vùng{' '}
                      <span className="font-semibold text-emerald-800">{lastHashtagMove.moves[0].toRegion}</span>.
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        jumpToMovedTarget(
                          lastHashtagMove.moves[0].toRegion,
                          lastHashtagMove.moves[0].noteId
                        )
                      }
                      className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-900 whitespace-nowrap"
                    >
                      <span>Xem vùng {lastHashtagMove.moves[0].toRegion}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="font-medium">
                      Đã tự động chuyển thành công{' '}
                      <span className="font-mono tabular-nums">{lastHashtagMove.moves.length}</span> ghi chú theo #hashtags:
                    </p>
                    <ul className="space-y-1 text-xs text-emerald-900">
                      {lastHashtagMove.moves.slice(0, 5).map((move) => (
                        <li key={move.noteId} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>
                            • <span className="font-semibold">“{move.noteTitle}”</span> (
                            <span className="font-mono">#{move.tag}</span>) → Vùng{' '}
                            <span className="font-semibold">{move.toRegion}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => jumpToMovedTarget(move.toRegion, move.noteId)}
                            className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
                          >
                            <span>Đi tới vùng</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                      {lastHashtagMove.moves.length > 5 && (
                        <li className="text-emerald-700">
                          ...và {lastHashtagMove.moves.length - 5} ghi chú khác.
                        </li>
                      )}
                    </ul>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onDismissHashtagMove}
              className="rounded-md p-1 text-emerald-700 hover:bg-emerald-100"
              aria-label="Đóng thông báo chuyển vùng"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Loading skeleton */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="h-4 w-3/4 rounded bg-slate-200" />
              <div className="mt-4 space-y-2">
                <div className="h-3 w-full rounded bg-slate-100" />
                <div className="h-3 w-5/6 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : displayRegions.length === 0 && pinnedNotes.length === 0 ? (
        /* Empty state */
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <FileText className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            {hasActiveFilter ? 'Không tìm thấy ghi chú phù hợp' : 'Danh sách ghi chú đang trống'}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            {hasActiveFilter
              ? 'Thử thay đổi từ khóa tìm kiếm, vùng hoặc xóa bộ lọc hiện tại.'
              : 'Nhấn nút Tạo ghi chú mới hoặc Tạo vùng mới để bắt đầu sắp xếp kiến thức.'}
          </p>
          <div className="mt-5 flex justify-center gap-2.5">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={onResetFilters}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Xóa bộ lọc
              </button>
            )}
            <button
              type="button"
              onClick={onCreateNote}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tạo ghi chú mới</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Pinned Section at Top */}
          {pinnedNotes.length > 0 && (
            <section
              id="region-pinned"
              className={`scroll-mt-48 space-y-4 transition-colors ${
                activeRegionJump === '__pinned__' ? 'ring-2 ring-blue-500/30 rounded-xl p-2 -m-2' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleToggleCollapse('__pinned__')}
                  className="flex items-center gap-2 text-left group"
                >
                  {collapsedRegions['__pinned__'] ? (
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  )}
                  <Pin className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600">
                    Vùng Đã ghim
                  </h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    ({pinnedNotes.length})
                  </span>
                </button>
              </div>

              {!collapsedRegions['__pinned__'] &&
                (viewMode === 'grid' ? (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {pinnedNotes.map(renderNoteCard)}
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
                    {pinnedNotes.map(renderNoteRow)}
                  </div>
                ))}
            </section>
          )}

          {/* Individual Region Sections */}
          {displayRegions.map(({ regionName, items }) => {
            const domId = getRegionDomId(regionName);
            const isCollapsed = Boolean(collapsedRegions[regionName]);
            const isHighlighted = activeRegionJump === regionName;

            return (
              <section
                key={regionName}
                id={domId}
                className={`scroll-mt-48 border-t border-slate-200 pt-6 first:border-t-0 first:pt-0 space-y-4 transition-all ${
                  isHighlighted ? 'ring-2 ring-blue-500/30 rounded-xl p-3 -mx-3 bg-blue-50/20' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleToggleCollapse(regionName)}
                    className="flex items-center gap-2 text-left group"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    )}
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600">
                      Vùng: {regionName}
                    </h3>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      ({items.length} ghi chú)
                    </span>
                  </button>

                  <div className="flex items-center gap-2">
                    {items.length === 0 && orderedRegions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteRegion(regionName)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 whitespace-nowrap"
                      >
                        Xóa vùng trống
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onCreateNoteInRegion(regionName)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-700 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Thêm vào vùng</span>
                    </button>
                  </div>
                </div>

                {!isCollapsed &&
                  (items.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-white px-5 py-8 text-center">
                      <p className="text-sm text-slate-500">
                        Vùng <span className="font-medium text-slate-700">{regionName}</span> chưa có ghi chú nào.
                      </p>
                      <button
                        type="button"
                        onClick={() => onCreateNoteInRegion(regionName)}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tạo ghi chú trong vùng này</span>
                      </button>
                    </div>
                  ) : viewMode === 'grid' ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {items.map(renderNoteCard)}
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
                      {items.map(renderNoteRow)}
                    </div>
                  ))}
              </section>
            );
          })}
        </div>
      )}

      {/* Floating Right-Edge Mục lục Dock */}
      <RegionOutlineDock
        items={outlineItems}
        activeKey={activeOutlineKey}
        allRegions={orderedRegions}
        autoRouteByHashtag={autoRouteByHashtag}
        hashtagRules={hashtagRules}
        onSelectRegion={scrollToRegion}
        onToggleAutoRoute={onToggleAutoRoute}
        onRunBatchHashtagRoute={onRunBatchHashtagRoute}
        onAddHashtagRule={onAddHashtagRule}
        onRemoveHashtagRule={onRemoveHashtagRule}
      />
    </div>
  );
}
