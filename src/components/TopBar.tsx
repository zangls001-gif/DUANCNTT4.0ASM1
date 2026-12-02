import { ArrowLeft, LogOut, Menu, Plus, Search, User, UserPlus, X } from 'lucide-react';
import type { AuthUser } from '../types/note';

interface TopBarProps {
  pageTitle: string;
  searchQuery: string;
  canGoBack: boolean;
  backLabel?: string;
  authUser: AuthUser | null;
  authLoading?: boolean;
  onGoBack: () => void;
  onSearchChange: (value: string) => void;
  onOpenMobileMenu: () => void;
  onCreateNote: () => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
}

export function TopBar({
  pageTitle,
  searchQuery,
  canGoBack,
  backLabel,
  authUser,
  authLoading = false,
  onGoBack,
  onSearchChange,
  onOpenMobileMenu,
  onCreateNote,
  onOpenLogin,
  onOpenRegister,
  onOpenSettings,
  onLogout,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 lg:hidden"
          aria-label="Mở menu điều hướng"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onGoBack}
          disabled={!canGoBack}
          title={canGoBack ? backLabel || 'Quay lại trang trước' : 'Đang ở trang đầu'}
          aria-label={canGoBack ? backLabel || 'Quay lại trang trước' : 'Không thể quay lại thêm'}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
            canGoBack
              ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900'
              : 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300'
          }`}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
          {pageTitle}
        </h1>
      </div>

      <div className="relative hidden max-w-sm flex-1 md:block">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm theo tiêu đề, nội dung hoặc tag..."
          aria-label="Tìm kiếm ghi chú"
          className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-9 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600"
            aria-label="Xóa từ khóa tìm kiếm"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={onCreateNote}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-slate-50 hover:text-blue-700 sm:text-sm whitespace-nowrap"
        >
          <Plus className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
          <span className="hidden sm:inline">Tạo ghi chú</span>
          <span className="sm:hidden">Mới</span>
        </button>

        <div className="hidden h-5 w-px bg-slate-200 sm:block" aria-hidden="true" />

        {authLoading ? (
          <span className="px-2 text-xs text-slate-400 whitespace-nowrap">Đang tải...</span>
        ) : authUser ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSettings}
              title={`Mở cài đặt tài khoản (${authUser.email})`}
              className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:inline-flex max-w-[160px]"
            >
              <User className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              <span className="truncate">{authUser.name}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Đăng xuất tài khoản"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 sm:text-sm whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Đăng xuất</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onOpenLogin}
              className="inline-flex shrink-0 items-center rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:px-3 sm:text-sm whitespace-nowrap"
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={onOpenRegister}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 sm:px-3.5 sm:text-sm whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Đăng ký</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
