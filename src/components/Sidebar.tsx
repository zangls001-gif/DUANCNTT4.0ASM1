import {
  Archive,
  FileText,
  FolderOpen,
  LayoutDashboard,
  Pin,
  Settings,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { NavSection } from '../types/note';

interface SidebarProps {
  activeSection: NavSection;
  selectedCategory: string;
  categories: Array<{ name: string; count: number }>;
  counts: {
    all: number;
    pinned: number;
    favorites: number;
    archive: number;
    trash: number;
  };
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (section: NavSection, category?: string) => void;
}

export function Sidebar({
  activeSection,
  selectedCategory,
  categories,
  counts,
  mobileOpen,
  onCloseMobile,
  onNavigate,
}: SidebarProps) {
  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'all', label: 'Tất cả ghi chú', icon: FileText, count: counts.all },
    { id: 'pinned', label: 'Đã ghim', icon: Pin, count: counts.pinned },
    { id: 'favorites', label: 'Yêu thích', icon: Star, count: counts.favorites },
    { id: 'archive', label: 'Lưu trữ', icon: Archive, count: counts.archive },
    { id: 'trash', label: 'Thùng rác', icon: Trash2, count: counts.trash },
    { id: 'ai', label: 'Trợ lý AI', icon: Sparkles },
    { id: 'settings', label: 'Setting', icon: Settings },
  ];

  const handleSelectNav = (id: NavSection, category = 'all') => {
    onNavigate(id, category);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
        <button
          type="button"
          onClick={() => handleSelectNav('dashboard')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-blue-600 rounded-md"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
            NF
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            NoteFlow
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          aria-label="Đóng thanh điều hướng"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Điều hướng chính">
        <div className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeSection === item.id && (item.id !== 'all' || selectedCategory === 'all');

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id, 'all')}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-blue-600' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`ml-2 font-mono text-xs tabular-nums ${
                      isActive ? 'text-blue-700' : 'text-slate-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-6 border-t border-slate-200 pt-5">
          <div className="px-3 pb-2 text-xs font-semibold tracking-normal text-slate-500">
            Danh mục
          </div>
          {categories.length === 0 ? (
            <p className="px-3 py-1.5 text-xs text-slate-400">Chưa có danh mục</p>
          ) : (
            <div className="space-y-0.5">
              {categories.map((cat) => {
                const isCatActive = activeSection === 'all' && selectedCategory === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => handleSelectNav('all', cat.name)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-sm transition-colors whitespace-nowrap ${
                      isCatActive
                        ? 'bg-blue-50 font-medium text-blue-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <FolderOpen
                        className={`h-4 w-4 shrink-0 ${isCatActive ? 'text-blue-600' : 'text-slate-400'}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{cat.name}</span>
                    </span>
                    <span
                      className={`ml-2 font-mono text-xs tabular-nums ${
                        isCatActive ? 'text-blue-700' : 'text-slate-400'
                      }`}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">{sidebarContent}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
