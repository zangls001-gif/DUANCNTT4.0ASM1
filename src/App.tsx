import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { AiAssistantView } from './components/AiAssistantView';
import { ArchiveTrashView } from './components/ArchiveTrashView';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardSettingsPanel } from './components/DashboardSettingsPanel';
import { DashboardView } from './components/DashboardView';
import { NoteEditorView } from './components/NoteEditorView';
import { NotesListView } from './components/NotesListView';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { TopBar } from './components/TopBar';
import type {
  AuthUser,
  HashtagMoveDetail,
  HashtagMoveNotice,
  HashtagRule,
  NavHistoryEntry,
  NavSection,
  Note,
  NoteTask,
  SortOption,
  ToastMessage,
  ToastType,
  ViewMode,
} from './types/note';
import {
  changeAccountPassword,
  fetchCurrentSession,
  loginAccount,
  logoutAccount,
  registerAccount,
  saveAccountData,
  subscribeAuthChanges,
  updateAccountProfile,
} from './utils/authClient';
import {
  extractHashtagsFromContent,
  findMatchingRegionByHashtags,
} from './utils/hashtagRouting';
import {
  DEFAULT_CATEGORIES,
  generateId,
  getDefaultGuestState,
  normalizeVietnamese,
} from './utils/storage';

function getNavLabel(entry: NavHistoryEntry): string {
  if (entry.section === 'dashboard') return 'Tổng quan';
  if (entry.section === 'all') {
    return entry.selectedCategory === 'all' ? 'Tất cả ghi chú' : `Vùng: ${entry.selectedCategory}`;
  }
  if (entry.section === 'pinned') return 'Đã ghim';
  if (entry.section === 'favorites') return 'Yêu thích';
  if (entry.section === 'archive') return 'Lưu trữ';
  if (entry.section === 'trash') return 'Thùng rác';
  if (entry.section === 'ai') return 'Trợ lý AI';
  if (entry.section === 'settings') return 'Setting';
  return 'Chỉnh sửa ghi chú';
}

export default function App() {
  const [notes, setNotes] = useState<Note[]>(() => getDefaultGuestState(DEFAULT_CATEGORIES).notes);
  const [regions, setRegions] = useState<string[]>(() => getDefaultGuestState(DEFAULT_CATEGORIES).regions);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [navHistory, setNavHistory] = useState<NavHistoryEntry[]>([]);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [newNoteDefaultRegion, setNewNoteDefaultRegion] = useState<string | undefined>(undefined);
  const [aiTargetNoteId, setAiTargetNoteId] = useState<string | null>(null);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [hasGuestChanges, setHasGuestChanges] = useState(false);
  const isFirstRenderRef = useRef(true);
  const skipNextSyncRef = useRef(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedTag, setSelectedTag] = useState('all');
  const [sortBy, setSortBy] = useState<SortOption>('updated-desc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [autoRouteByHashtag, setAutoRouteByHashtag] = useState(true);
  const [hashtagRules, setHashtagRules] = useState<HashtagRule[]>([]);
  const [lastHashtagMove, setLastHashtagMove] = useState<HashtagMoveNotice | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Confirmation modal states
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState(false);

  const pushToast = (type: ToastType, message: string, durationMs = 3600) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, durationMs);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Restore authenticated session on load and keep session synced across refreshes
  useEffect(() => {
    let active = true;
    fetchCurrentSession()
      .then((res) => {
        if (!active) return;
        if (res.user) {
          skipNextSyncRef.current = true;
          setAuthUser(res.user);
          if (res.data) {
            setNotes(res.data.notes);
            setRegions(res.data.regions.length > 0 ? res.data.regions : DEFAULT_CATEGORIES);
            setHashtagRules(res.data.hashtagRules);
          }
        }
      })
      .catch(() => {
        // Keep guest defaults if session check fails
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const unsubscribe = subscribeAuthChanges((updatedUser) => {
      if (!active) return;
      setAuthUser(updatedUser);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Sync changes ONLY when authenticated; in guest mode, edits remain temporary in memory until reload
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }

    if (!authUser) {
      setHasGuestChanges(true);
      return;
    }

    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      saveAccountData({ notes, regions, hashtagRules }).catch((err) => {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'Không thể lưu dữ liệu lên tài khoản.'
        );
      });
    }, 400);

    return () => window.clearTimeout(timer);
  }, [notes, regions, hashtagRules, authUser]);

  const openAuthModal = (mode: AuthModalMode) => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleLoginSubmit = async (payload: { email: string; password: string }) => {
    const res = await loginAccount(payload);
    skipNextSyncRef.current = true;
    setAuthUser(res.user);
    setNotes(res.data.notes);
    setRegions(res.data.regions.length > 0 ? res.data.regions : DEFAULT_CATEGORIES);
    setHashtagRules(res.data.hashtagRules);
    setHasGuestChanges(false);
    setActiveSection('dashboard');
    setNavHistory([]);
    setSelectedCategory('all');
    setSelectedTag('all');
    setEditingNoteId(null);
    pushToast('success', `Đăng nhập thành công! Chào mừng ${res.user.name}.`);
  };

  const handleRegisterSubmit = async (payload: {
    name: string;
    email: string;
    password: string;
    keepGuestNotes: boolean;
  }) => {
    const defaults = getDefaultGuestState(DEFAULT_CATEGORIES);
    const initialData = payload.keepGuestNotes
      ? { notes, regions, hashtagRules }
      : { notes: defaults.notes, regions: defaults.regions, hashtagRules: [] };

    const res = await registerAccount({
      name: payload.name,
      email: payload.email,
      password: payload.password,
      initialData,
    });
    skipNextSyncRef.current = true;
    setAuthUser(res.user);
    setNotes(res.data.notes);
    setRegions(res.data.regions.length > 0 ? res.data.regions : DEFAULT_CATEGORIES);
    setHashtagRules(res.data.hashtagRules);
    setHasGuestChanges(false);
    setActiveSection('dashboard');
    setNavHistory([]);
    setSelectedCategory('all');
    setSelectedTag('all');
    setEditingNoteId(null);
    pushToast('success', `Đăng ký thành công! Đã vào tài khoản ${res.user.name}.`);
    if (res.syncWarning) {
      pushToast('error', res.syncWarning, 5500);
    }
  };

  const handleUpdateProfileName = async (name: string) => {
    const updatedUser = await updateAccountProfile(name);
    setAuthUser(updatedUser);
    pushToast('success', 'Đã cập nhật tên hiển thị.');
  };

  const handleChangePassword = async (payload: {
    currentPassword: string;
    newPassword: string;
  }) => {
    await changeAccountPassword(payload);
    pushToast('success', 'Đã đổi mật khẩu thành công.');
  };

  const handleOpenSettings = () => {
    if (activeSection === 'settings') return;
    pushHistorySnapshot();
    setActiveSection('settings');
  };

  const handleLogout = async () => {
    try {
      await logoutAccount();
    } catch {
      // ignore network error and reset local state cleanly
    }
    const defaults = getDefaultGuestState(DEFAULT_CATEGORIES);
    skipNextSyncRef.current = true;
    setAuthUser(null);
    setNotes(defaults.notes);
    setRegions(defaults.regions);
    setHashtagRules([]);
    setHasGuestChanges(false);
    setActiveSection('dashboard');
    setNavHistory([]);
    setSelectedCategory('all');
    setSelectedTag('all');
    setEditingNoteId(null);
    pushToast(
      'info',
      'Đã đăng xuất. Chế độ dùng thử đã khôi phục về dữ liệu mặc định.',
      4500
    );
  };

  // Derived counts and category/tag lists
  const activeNotes = useMemo(() => notes.filter((n) => !n.isTrashed && !n.isArchived), [notes]);
  const pinnedNotes = useMemo(() => activeNotes.filter((n) => n.isPinned), [activeNotes]);
  const favoriteNotes = useMemo(() => activeNotes.filter((n) => n.isFavorite), [activeNotes]);
  const archivedNotes = useMemo(() => notes.filter((n) => !n.isTrashed && n.isArchived), [notes]);
  const trashedNotes = useMemo(() => notes.filter((n) => n.isTrashed), [notes]);

  const categoriesWithCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of regions) {
      map.set(r, 0);
    }
    for (const n of activeNotes) {
      map.set(n.category, (map.get(n.category) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [activeNotes, regions]);

  const allCategoryNames = useMemo(() => {
    const set = new Set<string>([...regions, ...DEFAULT_CATEGORIES]);
    for (const n of notes) {
      if (!n.isTrashed && n.category.trim()) {
        set.add(n.category.trim());
      }
    }
    return Array.from(set);
  }, [notes, regions]);

  const allTagNames = useMemo(() => {
    const set = new Set<string>();
    for (const n of activeNotes) {
      for (const tag of n.tags) {
        set.add(tag);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [activeNotes]);

  // Filter + Sort for list views
  const matchesSearch = (note: Note, q: string): boolean => {
    const query = normalizeVietnamese(q.trim());
    if (!query) return true;
    return (
      normalizeVietnamese(note.title).includes(query) ||
      normalizeVietnamese(note.content).includes(query) ||
      normalizeVietnamese(note.category).includes(query) ||
      note.tags.some((t) => normalizeVietnamese(t).includes(query))
    );
  };

  const filteredListNotes = useMemo(() => {
    let base = activeNotes;
    if (activeSection === 'pinned') base = pinnedNotes;
    if (activeSection === 'favorites') base = favoriteNotes;

    const filtered = base.filter((note) => {
      if (!matchesSearch(note, searchQuery)) return false;
      if (selectedCategory !== 'all' && note.category !== selectedCategory) return false;
      if (selectedTag !== 'all' && !note.tags.includes(selectedTag)) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (a.isPinned !== b.isPinned) {
        return a.isPinned ? -1 : 1;
      }
      if (sortBy === 'updated-desc') {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      if (sortBy === 'created-desc') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'created-asc') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'title-asc') {
        return a.title.localeCompare(b.title, 'vi');
      }
      return a.category.localeCompare(b.category, 'vi');
    });
  }, [
    activeNotes,
    pinnedNotes,
    favoriteNotes,
    activeSection,
    searchQuery,
    selectedCategory,
    selectedTag,
    sortBy,
  ]);

  const filteredArchived = useMemo(
    () =>
      archivedNotes
        .filter((n) => matchesSearch(n, searchQuery))
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [archivedNotes, searchQuery]
  );

  const filteredTrashed = useMemo(
    () =>
      trashedNotes
        .filter((n) => matchesSearch(n, searchQuery))
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [trashedNotes, searchQuery]
  );

  // Navigation handlers with history stack
  const buildCurrentSnapshot = (override?: Partial<NavHistoryEntry>): NavHistoryEntry => ({
    section: activeSection,
    selectedCategory,
    selectedTag,
    editingNoteId,
    newNoteDefaultRegion,
    aiTargetNoteId,
    ...override,
  });

  const pushHistorySnapshot = (override?: Partial<NavHistoryEntry>) => {
    const entry = buildCurrentSnapshot(override);
    setNavHistory((prev) => {
      const last = prev[prev.length - 1];
      if (
        last &&
        last.section === entry.section &&
        last.selectedCategory === entry.selectedCategory &&
        last.selectedTag === entry.selectedTag &&
        last.editingNoteId === entry.editingNoteId
      ) {
        return prev;
      }
      return [...prev.slice(-29), entry];
    });
  };

  const handleGoBack = () => {
    if (navHistory.length > 0) {
      const prevEntry = navHistory[navHistory.length - 1];
      setNavHistory((prev) => prev.slice(0, -1));
      setActiveSection(prevEntry.section);
      setSelectedCategory(prevEntry.selectedCategory);
      setSelectedTag(prevEntry.selectedTag);
      setEditingNoteId(prevEntry.editingNoteId);
      setNewNoteDefaultRegion(prevEntry.newNoteDefaultRegion);
      setAiTargetNoteId(prevEntry.aiTargetNoteId);
      return;
    }

    if (selectedCategory !== 'all' || selectedTag !== 'all') {
      setSelectedCategory('all');
      setSelectedTag('all');
      return;
    }

    if (activeSection !== 'dashboard') {
      setActiveSection('dashboard');
      setSelectedCategory('all');
      setSelectedTag('all');
    }
  };

  const canGoBack =
    navHistory.length > 0 ||
    activeSection !== 'dashboard' ||
    selectedCategory !== 'all' ||
    selectedTag !== 'all';

  const backLabel =
    navHistory.length > 0
      ? `Quay lại: ${getNavLabel(navHistory[navHistory.length - 1])}`
      : selectedCategory !== 'all' || selectedTag !== 'all'
        ? 'Quay lại: Tất cả vùng'
        : activeSection !== 'dashboard'
          ? 'Quay lại: Tổng quan'
          : undefined;

  const cameFromEditorNoteId = useMemo(() => {
    const last = navHistory[navHistory.length - 1];
    if (last && last.section === 'editor' && last.editingNoteId) {
      return last.editingNoteId;
    }
    return null;
  }, [navHistory]);

  const handleNavigate = (section: NavSection, category = 'all') => {
    if (section === activeSection && category === selectedCategory) return;
    pushHistorySnapshot();
    setActiveSection(section);
    setSelectedCategory(category);
    if (category !== 'all') {
      setSelectedTag('all');
    }
  };

  const handleCategoryFilterChange = (category: string) => {
    if (category === selectedCategory) return;
    pushHistorySnapshot();
    setSelectedCategory(category);
  };

  const handleTagFilterChange = (tag: string) => {
    if (tag === selectedTag) return;
    pushHistorySnapshot();
    setSelectedTag(tag);
  };

  const handleOpenNote = (noteId: string) => {
    if (activeSection === 'editor' && editingNoteId === noteId) return;
    pushHistorySnapshot();
    setNewNoteDefaultRegion(undefined);
    setEditingNoteId(noteId);
    setActiveSection('editor');
  };

  const handleCreateNote = (regionName?: string) => {
    pushHistorySnapshot();
    setNewNoteDefaultRegion(regionName);
    setEditingNoteId(null);
    setActiveSection('editor');
  };

  const handleCreateRegion = (rawName: string): { ok: boolean; error?: string } => {
    const clean = rawName.trim();
    if (!clean) {
      return { ok: false, error: 'Vui lòng nhập tên vùng mới.' };
    }
    if (regions.some((r) => r.toLowerCase() === clean.toLowerCase())) {
      return { ok: false, error: 'Tên vùng này đã tồn tại.' };
    }
    setRegions((prev) => [...prev, clean]);
    pushToast('success', `Đã tạo vùng mới "${clean}".`);
    return { ok: true };
  };

  const handleDeleteRegion = (regionName: string) => {
    setRegions((prev) => prev.filter((r) => r !== regionName));
    if (selectedCategory === regionName) {
      setSelectedCategory('all');
    }
    pushToast('info', `Đã xóa vùng trống "${regionName}".`);
  };

  const handleMoveNoteToRegion = (noteId: string, targetRegion: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? { ...n, category: targetRegion, updatedAt: new Date().toISOString() }
          : n
      )
    );
    pushToast('success', `Đã chuyển ghi chú sang vùng "${targetRegion}".`);
  };

  const handleResolveRegionFromTags = (tags: string[], currentRegion: string) => {
    if (!autoRouteByHashtag) return null;
    const matched = findMatchingRegionByHashtags(tags, allCategoryNames, notes, hashtagRules);
    if (matched && matched.region !== currentRegion) {
      return matched;
    }
    return null;
  };

  const handleQuickAddHashtag = (noteId: string, rawTag: string) => {
    const cleanTag = rawTag.replace(/^#/, '').trim();
    if (!cleanTag) return;

    const target = notes.find((n) => n.id === noteId);
    if (!target) return;

    const alreadyHas = target.tags.some((t) => t.toLowerCase() === cleanTag.toLowerCase());
    const nextTags = alreadyHas ? target.tags : [...target.tags, cleanTag].slice(0, 12);

    const matched = autoRouteByHashtag
      ? findMatchingRegionByHashtags([cleanTag], allCategoryNames, notes, hashtagRules)
      : null;
    const nextRegion = matched && matched.region !== target.category ? matched.region : target.category;
    const moved = nextRegion !== target.category;

    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? {
              ...n,
              tags: nextTags,
              category: nextRegion,
              updatedAt: new Date().toISOString(),
            }
          : n
      )
    );

    if (moved) {
      setLastHashtagMove({
        id: generateId('move'),
        moves: [
          {
            noteId: target.id,
            noteTitle: target.title,
            tag: cleanTag,
            fromRegion: target.category,
            toRegion: nextRegion,
          },
        ],
      });
      pushToast(
        'success',
        `Đã gắn #${cleanTag} và chuyển thành công "${target.title}" sang vùng "${nextRegion}".`,
        5500
      );
    } else if (!alreadyHas) {
      pushToast('info', `Đã gắn hashtag #${cleanTag} (ghi chú đang ở vùng "${target.category}").`);
    } else {
      pushToast('info', `Ghi chú đã có hashtag #${cleanTag}.`);
    }
  };

  const handleRunBatchHashtagRoute = () => {
    const movedDetails: HashtagMoveDetail[] = [];
    const now = new Date().toISOString();

    const updated = notes.map((note) => {
      if (note.isTrashed || note.isArchived) return note;
      const bodyTags = extractHashtagsFromContent(note.content);
      const combinedTags = Array.from(new Set([...note.tags, ...bodyTags]));
      if (combinedTags.length === 0) return note;

      const matched = findMatchingRegionByHashtags(
        combinedTags,
        allCategoryNames,
        notes,
        hashtagRules
      );
      if (matched && matched.region !== note.category) {
        movedDetails.push({
          noteId: note.id,
          noteTitle: note.title,
          tag: matched.matchedTag,
          fromRegion: note.category,
          toRegion: matched.region,
        });
        return {
          ...note,
          tags: combinedTags.slice(0, 12),
          category: matched.region,
          updatedAt: now,
        };
      }
      return note;
    });

    if (movedDetails.length > 0) {
      setNotes(updated);
      setLastHashtagMove({
        id: generateId('move'),
        moves: movedDetails,
      });
      const detail = movedDetails
        .slice(0, 2)
        .map((m) => `#${m.tag} → "${m.toRegion}"`)
        .join(', ');
      const suffix = movedDetails.length > 2 ? ` và ${movedDetails.length - 2} ghi chú khác` : '';
      pushToast(
        'success',
        `Đã chuyển thành công ${movedDetails.length} ghi chú vào vùng tương đồng (${detail}${suffix}).`,
        5500
      );
    } else {
      pushToast('info', 'Tất cả ghi chú hiện đã nằm đúng vùng tương đồng theo #hashtags.');
    }
  };

  const handleAddHashtagRule = (rawTag: string, region: string) => {
    const tag = rawTag.replace(/^#/, '').trim();
    if (!tag || !region) return;
    setHashtagRules((prev) => {
      const filtered = prev.filter((r) => r.tag.toLowerCase() !== tag.toLowerCase());
      return [...filtered, { tag, region }];
    });
    pushToast('success', `Đã thêm quy tắc #${tag} → vùng "${region}".`);
  };

  const handleRemoveHashtagRule = (tag: string) => {
    setHashtagRules((prev) => prev.filter((r) => r.tag !== tag));
    pushToast('info', `Đã xóa quy tắc #${tag}.`);
  };

  const handleBackFromEditor = () => {
    handleGoBack();
  };

  // CRUD & state mutations
  const handleSaveNote = (draft: {
    id?: string;
    title: string;
    content: string;
    category: string;
    tags: string[];
    tasks: NoteTask[];
    aiSummary?: string;
  }): Note | null => {
    const now = new Date().toISOString();

    if (draft.id) {
      const existing = notes.find((n) => n.id === draft.id);
      if (!existing) return null;
      const updatedNote: Note = {
        ...existing,
        title: draft.title,
        content: draft.content,
        category: draft.category,
        tags: draft.tags,
        tasks: draft.tasks,
        aiSummary: draft.aiSummary,
        updatedAt: now,
      };
      setNotes((prev) => prev.map((n) => (n.id === draft.id ? updatedNote : n)));
      pushToast('success', 'Đã lưu thay đổi ghi chú.');
      return updatedNote;
    }

    const newNote: Note = {
      id: generateId('note'),
      title: draft.title,
      content: draft.content,
      category: draft.category,
      tags: draft.tags,
      isPinned: false,
      isFavorite: false,
      isArchived: false,
      isTrashed: false,
      tasks: draft.tasks,
      aiSummary: draft.aiSummary,
      createdAt: now,
      updatedAt: now,
    };

    setNotes((prev) => [newNote, ...prev]);
    if (!regions.includes(newNote.category)) {
      setRegions((prev) => [...prev, newNote.category]);
    }
    setEditingNoteId(newNote.id);
    pushToast('success', 'Đã tạo ghi chú mới.');
    return newNote;
  };

  const handleTogglePin = (noteId: string) => {
    const target = notes.find((n) => n.id === noteId);
    if (!target) return;
    const nextPinned = !target.isPinned;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId ? { ...n, isPinned: nextPinned, updatedAt: new Date().toISOString() } : n
      )
    );
    pushToast('info', nextPinned ? 'Đã ghim ghi chú.' : 'Đã bỏ ghim ghi chú.');
  };

  const handleToggleFavorite = (noteId: string) => {
    const target = notes.find((n) => n.id === noteId);
    if (!target) return;
    const nextFav = !target.isFavorite;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId ? { ...n, isFavorite: nextFav, updatedAt: new Date().toISOString() } : n
      )
    );
    pushToast('info', nextFav ? 'Đã thêm vào Yêu thích.' : 'Đã bỏ khỏi Yêu thích.');
  };

  const handleToggleArchive = (noteId: string) => {
    const target = notes.find((n) => n.id === noteId);
    if (!target) return;
    const nextArchive = !target.isArchived;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? {
              ...n,
              isArchived: nextArchive,
              isPinned: nextArchive ? false : n.isPinned,
              updatedAt: new Date().toISOString(),
            }
          : n
      )
    );
    pushToast(
      'success',
      nextArchive ? 'Đã chuyển ghi chú vào Lưu trữ.' : 'Đã mở lại ghi chú về danh sách chính.'
    );
    if (activeSection === 'editor' && nextArchive) {
      handleGoBack();
    }
  };

  const handleTrashNote = (noteId: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? { ...n, isTrashed: true, isPinned: false, updatedAt: new Date().toISOString() }
          : n
      )
    );
    pushToast('info', 'Đã chuyển ghi chú vào Thùng rác.');
    if (activeSection === 'editor' && editingNoteId === noteId) {
      handleGoBack();
    }
  };

  const handleRestoreFromTrash = (noteId: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? { ...n, isTrashed: false, updatedAt: new Date().toISOString() }
          : n
      )
    );
    pushToast('success', 'Đã khôi phục ghi chú từ Thùng rác.');
  };

  const handleConfirmDeleteForever = () => {
    if (!deleteTargetId) return;
    setNotes((prev) => prev.filter((n) => n.id !== deleteTargetId));
    setDeleteTargetId(null);
    pushToast('success', 'Đã xóa vĩnh viễn ghi chú.');
  };

  const handleConfirmEmptyTrash = () => {
    setNotes((prev) => prev.filter((n) => !n.isTrashed));
    setConfirmEmptyTrash(false);
    pushToast('success', 'Đã dọn sạch toàn bộ Thùng rác.');
  };

  // AI Application handlers (user explicitly confirms before mutating note)
  const handleApplyAiSummary = (noteId: string, summaryText: string, mode: 'meta' | 'append') => {
    const now = new Date().toISOString();
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        if (mode === 'meta') {
          return { ...n, aiSummary: summaryText, updatedAt: now };
        }
        const separator = n.content.trim() ? '\n\n--- Tóm tắt AI ---\n' : '';
        return { ...n, content: `${n.content}${separator}${summaryText}`, updatedAt: now };
      })
    );
    pushToast(
      'success',
      mode === 'meta' ? 'Đã lưu tóm tắt vào ghi chú.' : 'Đã chèn bản tóm tắt vào cuối ghi chú.'
    );
  };

  const handleApplyAiTitle = (noteId: string, newTitle: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId ? { ...n, title: newTitle, updatedAt: new Date().toISOString() } : n
      )
    );
    pushToast('success', 'Đã cập nhật tiêu đề theo đề xuất AI.');
  };

  const handleApplyAiCategorization = (noteId: string, category: string, suggestedTags: string[]) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        const mergedTags = Array.from(new Set([...n.tags, ...suggestedTags])).slice(0, 12);
        return {
          ...n,
          category,
          tags: mergedTags,
          updatedAt: new Date().toISOString(),
        };
      })
    );
    pushToast('success', 'Đã áp dụng danh mục và Tags từ AI.');
  };

  const handleApplyAiTasks = (noteId: string, taskTexts: string[]) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        const existingLower = new Set(n.tasks.map((t) => t.text.toLowerCase()));
        const added: NoteTask[] = taskTexts
          .filter((txt) => !existingLower.has(txt.toLowerCase()))
          .map((txt) => ({ id: generateId('task'), text: txt, completed: false }));
        return {
          ...n,
          tasks: [...n.tasks, ...added],
          updatedAt: new Date().toISOString(),
        };
      })
    );
    pushToast('success', `Đã thêm ${taskTexts.length} công việc vào ghi chú.`);
  };

  const editingNote = useMemo(
    () => (editingNoteId ? notes.find((n) => n.id === editingNoteId) ?? null : null),
    [notes, editingNoteId]
  );

  // Dynamic page title for TopBar
  const pageTitle = useMemo(() => {
    if (activeSection === 'dashboard') return 'Tổng quan';
    if (activeSection === 'all') {
      return selectedCategory === 'all' ? 'Tất cả ghi chú' : `Vùng: ${selectedCategory}`;
    }
    if (activeSection === 'pinned') return 'Ghi chú đã ghim';
    if (activeSection === 'favorites') return 'Ghi chú yêu thích';
    if (activeSection === 'archive') return 'Lưu trữ';
    if (activeSection === 'trash') return 'Thùng rác';
    if (activeSection === 'ai') return 'Trợ lý AI';
    if (activeSection === 'settings') return 'Setting';
    return editingNote ? 'Chi tiết & Chỉnh sửa ghi chú' : 'Tạo ghi chú mới';
  }, [activeSection, selectedCategory, editingNote]);

  // If user types in TopBar search while on Dashboard or Editor, switch smoothly to All Notes to show live matches
  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (value.trim() && (activeSection === 'dashboard' || activeSection === 'editor')) {
      pushHistorySnapshot();
      setActiveSection('all');
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        selectedCategory={selectedCategory}
        categories={categoriesWithCounts}
        counts={{
          all: activeNotes.length,
          pinned: pinnedNotes.length,
          favorites: favoriteNotes.length,
          archive: archivedNotes.length,
          trash: trashedNotes.length,
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={handleNavigate}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          pageTitle={pageTitle}
          searchQuery={searchQuery}
          canGoBack={canGoBack}
          backLabel={backLabel}
          authUser={authUser}
          authLoading={authLoading}
          onGoBack={handleGoBack}
          onSearchChange={handleSearchChange}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onCreateNote={() => handleCreateNote()}
          onOpenLogin={() => openAuthModal('login')}
          onOpenRegister={() => openAuthModal('register')}
          onOpenSettings={handleOpenSettings}
          onLogout={handleLogout}
        />

        {/* Mobile search bar */}
        <div className="border-b border-slate-200 bg-white px-4 py-2.5 sm:hidden">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Tìm tiêu đề, nội dung, tag..."
              aria-label="Tìm kiếm ghi chú trên di động"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-9 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => handleSearchChange('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400"
                aria-label="Xóa tìm kiếm"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {authLoading ? (
            <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" aria-hidden="true" />
              <p className="text-sm font-medium">Đang tải không gian làm việc...</p>
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <DashboardView
                  notes={notes}
                  canGoBack={canGoBack}
                  backLabel={backLabel}
                  onBack={handleGoBack}
                  onNavigate={handleNavigate}
                  onOpenNote={handleOpenNote}
                  onCreateNote={() => handleCreateNote()}
                  onTogglePin={handleTogglePin}
                  onToggleFavorite={handleToggleFavorite}
                />
              )}

              {activeSection === 'settings' && (
                <DashboardSettingsPanel
                  authUser={authUser}
                  notes={notes}
                  regions={allCategoryNames}
                  hashtagRules={hashtagRules}
                  autoRouteByHashtag={autoRouteByHashtag}
                  canGoBack={canGoBack}
                  backLabel={backLabel}
                  onBack={handleGoBack}
                  onToggleAutoRoute={setAutoRouteByHashtag}
                  onNavigate={handleNavigate}
                  onOpenLogin={() => openAuthModal('login')}
                  onOpenRegister={() => openAuthModal('register')}
                  onLogout={handleLogout}
                  onUpdateProfileName={handleUpdateProfileName}
                  onChangePassword={handleChangePassword}
                />
              )}

          {(activeSection === 'all' ||
            activeSection === 'pinned' ||
            activeSection === 'favorites') && (
            <NotesListView
              title={
                activeSection === 'pinned'
                  ? 'Ghi chú đã ghim'
                  : activeSection === 'favorites'
                    ? 'Ghi chú yêu thích'
                    : selectedCategory === 'all'
                      ? 'Tất cả ghi chú'
                      : `Danh mục: ${selectedCategory}`
              }
              subtitle={
                activeSection === 'pinned'
                  ? 'Những ghi chú quan trọng được ưu tiên giữ ở đầu không gian làm việc.'
                  : activeSection === 'favorites'
                    ? 'Bộ sưu tập các ghi chú được bạn đánh dấu yêu thích.'
                    : 'Tìm kiếm, lọc theo danh mục hoặc tags và sắp xếp ghi chú linh hoạt.'
              }
              notes={filteredListNotes}
              regions={allCategoryNames}
              allTags={allTagNames}
              selectedCategory={selectedCategory}
              selectedTag={selectedTag}
              sortBy={sortBy}
              viewMode={viewMode}
              searchQuery={searchQuery}
              isPinnedSection={activeSection === 'pinned'}
              canGoBack={canGoBack}
              backLabel={backLabel}
              onBack={handleGoBack}
              autoRouteByHashtag={autoRouteByHashtag}
              hashtagRules={hashtagRules}
              lastHashtagMove={lastHashtagMove}
              onDismissHashtagMove={() => setLastHashtagMove(null)}
              onCategoryChange={handleCategoryFilterChange}
              onTagChange={handleTagFilterChange}
              onSortChange={setSortBy}
              onViewModeChange={setViewMode}
              onResetFilters={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setSelectedTag('all');
              }}
              onOpenNote={handleOpenNote}
              onCreateNote={() => handleCreateNote(selectedCategory !== 'all' ? selectedCategory : undefined)}
              onCreateNoteInRegion={(regionName) => handleCreateNote(regionName)}
              onCreateRegion={handleCreateRegion}
              onDeleteRegion={handleDeleteRegion}
              onMoveNoteToRegion={handleMoveNoteToRegion}
              onQuickAddHashtag={handleQuickAddHashtag}
              onToggleAutoRoute={setAutoRouteByHashtag}
              onRunBatchHashtagRoute={handleRunBatchHashtagRoute}
              onAddHashtagRule={handleAddHashtagRule}
              onRemoveHashtagRule={handleRemoveHashtagRule}
              onTogglePin={handleTogglePin}
              onToggleFavorite={handleToggleFavorite}
              onArchiveNote={handleToggleArchive}
              onTrashNote={handleTrashNote}
            />
          )}

          {activeSection === 'editor' && (
            <NoteEditorView
              note={editingNote}
              categories={allCategoryNames}
              defaultCategory={newNoteDefaultRegion}
              onBack={handleBackFromEditor}
              onResolveRegionFromTags={handleResolveRegionFromTags}
              onSuggestRegionFromTags={(candidateTags) =>
                findMatchingRegionByHashtags(candidateTags, allCategoryNames, notes, hashtagRules)
              }
              onAddHashtagRule={handleAddHashtagRule}
              onCreateRegion={handleCreateRegion}
              onNotifyAutoRoute={(info) => {
                if (info.noteId) {
                  setLastHashtagMove({
                    id: generateId('move'),
                    moves: [
                      {
                        noteId: info.noteId,
                        noteTitle: info.noteTitle,
                        tag: info.matchedTag,
                        fromRegion: info.fromRegion,
                        toRegion: info.toRegion,
                      },
                    ],
                  });
                }
                pushToast(
                  'success',
                  `Đã gắn #${info.matchedTag} và chuyển thành công từ "${info.fromRegion}" sang vùng "${info.toRegion}".`,
                  5500
                );
              }}
              onSave={handleSaveNote}
              onTogglePin={handleTogglePin}
              onToggleFavorite={handleToggleFavorite}
              onToggleArchive={handleToggleArchive}
              onTrashNote={handleTrashNote}
              onOpenAiForNote={(id) => {
                pushHistorySnapshot({
                  section: 'editor',
                  editingNoteId: id,
                });
                setEditingNoteId(id);
                setAiTargetNoteId(id);
                setActiveSection('ai');
              }}
            />
          )}

          {activeSection === 'ai' && (
            <AiAssistantView
              notes={notes}
              allCategories={allCategoryNames}
              initialNoteId={aiTargetNoteId}
              cameFromEditorNoteId={cameFromEditorNoteId}
              canGoBack={canGoBack}
              backLabel={backLabel}
              onBack={handleGoBack}
              onApplySummary={handleApplyAiSummary}
              onApplyTitle={handleApplyAiTitle}
              onApplyCategorization={handleApplyAiCategorization}
              onApplyTasks={handleApplyAiTasks}
              onOpenNote={handleOpenNote}
            />
          )}

          {(activeSection === 'archive' || activeSection === 'trash') && (
            <ArchiveTrashView
              mode={activeSection}
              notes={activeSection === 'archive' ? filteredArchived : filteredTrashed}
              searchQuery={searchQuery}
              canGoBack={canGoBack}
              backLabel={backLabel}
              onBack={handleGoBack}
              onOpenNote={handleOpenNote}
              onUnarchiveNote={handleToggleArchive}
              onTrashNote={handleTrashNote}
              onRestoreFromTrash={handleRestoreFromTrash}
              onRequestDeleteForever={(id) => setDeleteTargetId(id)}
              onRequestEmptyTrash={() => setConfirmEmptyTrash(true)}
            />
          )}
            </>
          )}
        </main>
      </div>

      {/* Confirmation Modals */}
      <ConfirmModal
        open={Boolean(deleteTargetId)}
        title="Xóa vĩnh viễn ghi chú?"
        description="Ghi chú này sẽ bị xóa hoàn toàn khỏi bộ nhớ trình duyệt và không thể khôi phục lại."
        confirmLabel="Xóa vĩnh viễn"
        variant="danger"
        onConfirm={handleConfirmDeleteForever}
        onCancel={() => setDeleteTargetId(null)}
      />

      <ConfirmModal
        open={confirmEmptyTrash}
        title="Dọn sạch toàn bộ thùng rác?"
        description={`Tất cả ${trashedNotes.length} ghi chú trong thùng rác sẽ bị xóa vĩnh viễn và không thể khôi phục.`}
        confirmLabel="Dọn sạch thùng rác"
        variant="danger"
        onConfirm={handleConfirmEmptyTrash}
        onCancel={() => setConfirmEmptyTrash(false)}
      />

      <AuthModal
        open={authModalOpen}
        mode={authModalMode}
        hasGuestChanges={hasGuestChanges}
        onModeChange={setAuthModalMode}
        onClose={() => setAuthModalOpen(false)}
        onSubmitLogin={handleLoginSubmit}
        onSubmitRegister={handleRegisterSubmit}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
