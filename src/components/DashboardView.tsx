import { ArrowLeft, ArrowRight, CheckSquare, FileText, Pin, Plus, Sparkles, Star } from 'lucide-react';
import type { NavSection, Note } from '../types/note';
import { formatDateVi } from '../utils/storage';

interface DashboardViewProps {
  notes: Note[];
  canGoBack: boolean;
  backLabel?: string;
  onBack: () => void;
  onNavigate: (section: NavSection, category?: string) => void;
  onOpenNote: (noteId: string) => void;
  onCreateNote: () => void;
  onTogglePin: (noteId: string) => void;
  onToggleFavorite: (noteId: string) => void;
}

export function DashboardView({
  notes,
  canGoBack,
  backLabel,
  onBack,
  onNavigate,
  onOpenNote,
  onCreateNote,
  onTogglePin,
  onToggleFavorite,
}: DashboardViewProps) {
  const activeNotes = notes.filter((n) => !n.isTrashed && !n.isArchived);
  const pinnedNotes = activeNotes.filter((n) => n.isPinned);
  const favoriteCount = activeNotes.filter((n) => n.isFavorite).length;
  const openTasksCount = activeNotes.reduce(
    (sum, n) => sum + n.tasks.filter((t) => !t.completed).length,
    0
  );

  const recentNotes = [...activeNotes]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 6);

  const categoryBreakdown = Array.from(
    activeNotes.reduce((map, note) => {
      map.set(note.category, (map.get(note.category) ?? 0) + 1);
      return map;
    }, new Map<string, number>())
  ).sort((a, b) => b[1] - a[1]);

  const stats: Array<{
    label: string;
    value: number;
    hint: string;
    target: NavSection;
  }> = [
    {
      label: 'Ghi chú đang mở',
      value: activeNotes.length,
      hint: 'Chưa lưu trữ và chưa xóa',
      target: 'all',
    },
    {
      label: 'Đã ghim',
      value: pinnedNotes.length,
      hint: 'Ưu tiên theo dõi nhanh',
      target: 'pinned',
    },
    {
      label: 'Yêu thích',
      value: favoriteCount,
      hint: 'Đánh dấu quan trọng',
      target: 'favorites',
    },
    {
      label: 'Đầu việc chưa xong',
      value: openTasksCount,
      hint: 'Trích xuất hoặc tự thêm',
      target: 'all',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Centered Header & Full-Width Action Buttons */}
      <div className="space-y-5 border-b border-slate-200 pb-6">
        <div className="relative flex min-h-10 items-center justify-center px-11">
          {canGoBack && (
            <button
              type="button"
              onClick={onBack}
              title={backLabel || 'Quay lại trang trước'}
              aria-label={backLabel || 'Quay lại trang trước'}
              className="absolute left-0 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <h2 className="text-center font-display text-3xl font-bold tracking-tight text-slate-900 text-balance sm:text-4xl">
            Không gian ghi chú cá nhân
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onCreateNote}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Tạo ghi chú mới</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ai')}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-slate-50 hover:text-blue-700 whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
            <span>Mở Trợ lý AI</span>
          </button>
        </div>
      </div>

      {/* 4-column Bordered Centered KPI Cards */}
      <section aria-label="Thống kê nhanh">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map((stat) => (
            <button
              key={stat.label}
              type="button"
              onClick={() => onNavigate(stat.target)}
              className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-4 text-center transition-colors hover:border-blue-300 hover:bg-slate-50/70 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <span className="text-base font-semibold leading-snug text-slate-700 sm:text-lg">
                {stat.label}
              </span>
              <span className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
                {stat.value}
              </span>
            </button>
          ))}
        </div>
      </section>

      {activeNotes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <FileText className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">Chưa có ghi chú đang mở</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Hãy tạo ghi chú đầu tiên của bạn hoặc kiểm tra mục Lưu trữ và Thùng rác.
          </p>
          <button
            type="button"
            onClick={onCreateNote}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tạo ghi chú đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* Recent Notes (2 columns on desktop) */}
          <section className="lg:col-span-2" aria-label="Ghi chú gần đây">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Ghi chú cập nhật gần đây</h3>
              <button
                type="button"
                onClick={() => onNavigate('all', 'all')}
                className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                <span>Xem tất cả</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {recentNotes.map((note) => {
                const totalTasks = note.tasks.length;
                const doneTasks = note.tasks.filter((t) => t.completed).length;

                return (
                  <article
                    key={note.id}
                    className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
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
                            title={note.isFavorite ? 'Bỏ yêu thích' : 'Đánh dấu yêu thích'}
                            aria-label={note.isFavorite ? 'Bỏ yêu thích' : 'Đánh dấu yêu thích'}
                            className={`rounded-md p-1.5 transition-colors ${
                              note.isFavorite
                                ? 'bg-amber-50 text-amber-600'
                                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'
                            }`}
                          >
                            <Star
                              className="h-3.5 w-3.5"
                              fill={note.isFavorite ? 'currentColor' : 'none'}
                            />
                          </button>
                        </div>
                      </div>

                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">
                        {note.content || 'Ghi chú chưa có nội dung.'}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="font-medium text-slate-700">{note.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatDateVi(note.updatedAt)}</span>
                      </div>

                      {totalTasks > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500 tabular-nums">
                          <CheckSquare className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          {doneTasks}/{totalTasks}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Right column: Pinned quick access & Category distribution */}
          <aside className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Ghi chú đã ghim</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('pinned')}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Tất cả
                </button>
              </div>
              {pinnedNotes.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  Chưa có ghi chú nào được ghim. Nhấn biểu tượng ghim để giữ ghi chú quan trọng tại đây.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {pinnedNotes.slice(0, 4).map((note) => (
                    <li key={note.id} className="py-2.5 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => onOpenNote(note.id)}
                        className="w-full text-left group"
                      >
                        <p className="truncate text-sm font-medium text-slate-800 group-hover:text-blue-600">
                          {note.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {note.category} · <span className="font-mono tabular-nums">{formatDateVi(note.updatedAt)}</span>
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">Phân bổ theo danh mục</h3>
              <div className="mt-4 space-y-3">
                {categoryBreakdown.map(([cat, count]) => {
                  const pct = activeNotes.length > 0 ? Math.round((count / activeNotes.length) * 100) : 0;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => onNavigate('all', cat)}
                      className="block w-full text-left group"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 group-hover:text-blue-600">{cat}</span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {count} ghi chú ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
