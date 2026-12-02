export interface NoteTask {
  id: string;
  text: string;
  completed: boolean;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  isPinned: boolean;
  isFavorite: boolean;
  isArchived: boolean;
  isTrashed: boolean;
  tasks: NoteTask[];
  aiSummary?: string;
  createdAt: string;
  updatedAt: string;
}

export type NavSection =
  | 'dashboard'
  | 'all'
  | 'pinned'
  | 'favorites'
  | 'archive'
  | 'trash'
  | 'ai'
  | 'settings'
  | 'editor';

export type SortOption = 'updated-desc' | 'created-desc' | 'created-asc' | 'title-asc' | 'category-asc';

export type ViewMode = 'grid' | 'list';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}

export type AiActionType = 'summarize' | 'smart-title' | 'categorize' | 'extract-tasks';

export interface AiSummarizeResult {
  summary: string;
  keyPoints: string[];
}

export interface AiSmartTitleResult {
  titles: string[];
}

export interface AiCategorizeResult {
  category: string;
  tags: string[];
}

export interface AiExtractTasksResult {
  tasks: string[];
}

export interface HashtagRule {
  tag: string;
  region: string;
}

export interface HashtagMoveDetail {
  noteId: string;
  noteTitle: string;
  tag: string;
  fromRegion: string;
  toRegion: string;
}

export interface HashtagMoveNotice {
  id: string;
  moves: HashtagMoveDetail[];
}

export interface NavHistoryEntry {
  section: NavSection;
  selectedCategory: string;
  selectedTag: string;
  editingNoteId: string | null;
  newNoteDefaultRegion?: string;
  aiTargetNoteId: string | null;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
  lastSignInAt?: string;
}
