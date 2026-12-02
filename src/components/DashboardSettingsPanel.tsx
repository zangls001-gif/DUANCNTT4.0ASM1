import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  Save,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import type { AuthUser, HashtagRule, NavSection, Note } from '../types/note';
import { isUsingSupabaseBackend } from '../utils/authClient';
import { formatDateTimeVi } from '../utils/storage';

interface DashboardSettingsPanelProps {
  authUser: AuthUser | null;
  notes: Note[];
  regions: string[];
  hashtagRules: HashtagRule[];
  autoRouteByHashtag: boolean;
  canGoBack?: boolean;
  backLabel?: string;
  onBack?: () => void;
  onToggleAutoRoute: (value: boolean) => void;
  onNavigate: (section: NavSection, category?: string) => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onLogout: () => Promise<void>;
  onUpdateProfileName: (name: string) => Promise<void>;
  onChangePassword: (payload: { currentPassword: string; newPassword: string }) => Promise<void>;
}

export function DashboardSettingsPanel({
  authUser,
  notes,
  regions,
  hashtagRules,
  autoRouteByHashtag,
  canGoBack = false,
  backLabel,
  onBack,
  onToggleAutoRoute,
  onNavigate,
  onOpenLogin,
  onOpenRegister,
  onLogout,
  onUpdateProfileName,
  onChangePassword,
}: DashboardSettingsPanelProps) {
  const [displayName, setDisplayName] = useState(authUser?.name ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [copiedId, setCopiedId] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setDisplayName(authUser?.name ?? '');
    setProfileNotice(null);
    setPasswordNotice(null);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  }, [authUser?.id, authUser?.name]);

  const activeNotes = notes.filter((n) => !n.isTrashed && !n.isArchived);
  const pinnedCount = activeNotes.filter((n) => n.isPinned).length;
  const favoriteCount = activeNotes.filter((n) => n.isFavorite).length;
  const archivedCount = notes.filter((n) => !n.isTrashed && n.isArchived).length;
  const trashedCount = notes.filter((n) => n.isTrashed).length;
  const usingSupabase = isUsingSupabaseBackend();

  const handleCopyUserId = async () => {
    if (!authUser?.id) return;
    try {
      await navigator.clipboard.writeText(authUser.id);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setProfileNotice(null);
    const trimmed = displayName.trim();
    if (!trimmed) {
      setProfileNotice({ type: 'error', text: 'Vui lòng nhập tên hiển thị.' });
      return;
    }
    setSavingProfile(true);
    try {
      await onUpdateProfileName(trimmed);
      setProfileNotice({ type: 'success', text: 'Đã cập nhật tên hiển thị thành công.' });
    } catch (err) {
      setProfileNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể cập nhật thông tin tài khoản.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordNotice(null);
    if (!currentPassword) {
      setPasswordNotice({ type: 'error', text: 'Vui lòng nhập mật khẩu hiện tại.' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordNotice({ type: 'error', text: 'Mật khẩu mới cần có ít nhất 6 ký tự.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordNotice({ type: 'error', text: 'Mật khẩu xác nhận không khớp.' });
      return;
    }

    setSavingPassword(true);
    try {
      await onChangePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice({ type: 'success', text: 'Đã đổi mật khẩu thành công.' });
    } catch (err) {
      setPasswordNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể đổi mật khẩu lúc này.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogoutClick = async () => {
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  const workspaceRows: Array<{ label: string; value: number }> = [
    { label: 'Ghi chú đang mở', value: activeNotes.length },
    { label: 'Ghi chú đã ghim', value: pinnedCount },
    { label: 'Ghi chú yêu thích', value: favoriteCount },
    { label: 'Đang lưu trữ', value: archivedCount },
    { label: 'Trong thùng rác', value: trashedCount },
    { label: 'Số vùng phân loại', value: regions.length },
    { label: 'Quy tắc tự chuyển #hashtag', value: hashtagRules.length },
  ];

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <div className="flex flex-wrap items-center gap-2.5">
          {canGoBack && onBack && (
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
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Setting</h2>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Quản lý thông tin tài khoản, mật khẩu, phiên đăng nhập và tùy chỉnh không gian ghi chú.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Account Information */}
        <section
          aria-labelledby="settings-account-heading"
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <User className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 id="settings-account-heading" className="text-base font-semibold text-slate-900">
                  Thông tin tài khoản
                </h3>
                <p className="text-xs text-slate-500">
                  {authUser
                    ? usingSupabase
                      ? 'Đang đồng bộ trực tiếp với Supabase'
                      : 'Đang đồng bộ với máy chủ ứng dụng'
                    : 'Chế độ dùng thử — dữ liệu đặt lại mặc định khi tải lại trang'}
                </p>
              </div>
            </div>

            {authUser && (
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogoutClick}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-60 whitespace-nowrap"
              >
                {loggingOut ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Đăng xuất</span>
              </button>
            )}
          </div>

          {!authUser ? (
            <div className="mt-5 space-y-4">
              <div className="divide-y divide-slate-100 text-sm">
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-500">Trạng thái</span>
                  <span className="font-medium text-slate-900">Chưa đăng nhập</span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-500">Lưu trữ dữ liệu</span>
                  <span className="font-medium text-slate-700">Tạm thời trong phiên</span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-500">Hệ thống tài khoản</span>
                  <span className="font-medium text-slate-700">
                    {usingSupabase ? 'Supabase Auth' : 'Máy chủ cục bộ'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Đăng nhập</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenRegister}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Đăng ký tài khoản</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              <div className="divide-y divide-slate-100 text-sm">
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <span className="text-slate-500 shrink-0">Email</span>
                  <span className="truncate font-medium text-slate-900">{authUser.email}</span>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <span className="text-slate-500 shrink-0">Mã tài khoản</span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="truncate font-mono text-xs text-slate-600 tabular-nums max-w-[180px]">
                      {authUser.id}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyUserId}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      aria-label="Sao chép mã tài khoản"
                    >
                      {copiedId ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                          <span>Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Sao chép</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                {authUser.createdAt && (
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <span className="text-slate-500 shrink-0">Ngày tạo</span>
                    <span className="font-mono text-xs text-slate-700 tabular-nums">
                      {formatDateTimeVi(authUser.createdAt)}
                    </span>
                  </div>
                )}
                {authUser.lastSignInAt && (
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <span className="text-slate-500 shrink-0">Đăng nhập gần nhất</span>
                    <span className="font-mono text-xs text-slate-700 tabular-nums">
                      {formatDateTimeVi(authUser.lastSignInAt)}
                    </span>
                  </div>
                )}
              </div>

              <form onSubmit={handleProfileSubmit} className="space-y-3 border-t border-slate-100 pt-4">
                <label htmlFor="settings-display-name" className="block text-xs font-semibold text-slate-700">
                  Tên hiển thị
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="settings-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    maxLength={60}
                    placeholder="Nhập tên hiển thị..."
                    className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingProfile || displayName.trim() === authUser.name}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                  >
                    {savingProfile ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Save className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>Lưu tên</span>
                  </button>
                </div>
                {profileNotice && (
                  <p
                    role="status"
                    className={`text-xs font-medium ${
                      profileNotice.type === 'success' ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {profileNotice.text}
                  </p>
                )}
              </form>
            </div>
          )}
        </section>

        {/* Password & Session Security */}
        <section
          aria-labelledby="settings-security-heading"
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 id="settings-security-heading" className="text-base font-semibold text-slate-900">
                Mật khẩu &amp; Phiên đăng nhập
              </h3>
              <p className="text-xs text-slate-500">
                Quản lý mật khẩu và trạng thái duy trì đăng nhập tự động
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-5">
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-700">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                {authUser
                  ? 'Tài khoản đang được ghi nhớ tự động trên trình duyệt này. Khi tải lại trang bạn sẽ vào thẳng không gian làm việc cho đến khi bấm Đăng xuất.'
                  : 'Khi bạn đăng nhập hoặc đăng ký, phiên làm việc sẽ tự động được giữ lại qua các lần tải lại trang.'}
              </span>
            </div>

            {!authUser ? (
              <p className="text-sm text-slate-500">
                Hãy đăng nhập hoặc tạo tài khoản để thiết lập và thay đổi mật khẩu riêng của bạn.
              </p>
            ) : (
              <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="settings-current-pwd" className="block text-xs font-semibold text-slate-700">
                    Mật khẩu hiện tại
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="settings-current-pwd"
                      type={showCurrentPwd ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      autoComplete="current-password"
                      placeholder="Nhập mật khẩu hiện tại"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-10 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPwd((v) => !v)}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                      aria-label={showCurrentPwd ? 'Ẩn mật khẩu hiện tại' : 'Hiện mật khẩu hiện tại'}
                    >
                      {showCurrentPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="settings-new-pwd" className="block text-xs font-semibold text-slate-700">
                      Mật khẩu mới
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="settings-new-pwd"
                        type={showNewPwd ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        autoComplete="new-password"
                        minLength={6}
                        maxLength={128}
                        placeholder="Tối thiểu 6 ký tự"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-10 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPwd((v) => !v)}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                        aria-label={showNewPwd ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                      >
                        {showNewPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="settings-confirm-pwd" className="block text-xs font-semibold text-slate-700">
                      Xác nhận mật khẩu mới
                    </label>
                    <input
                      id="settings-confirm-pwd"
                      type={showNewPwd ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      minLength={6}
                      maxLength={128}
                      placeholder="Nhập lại mật khẩu mới"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {passwordNotice && (
                  <p
                    role="status"
                    className={`text-xs font-medium ${
                      passwordNotice.type === 'success' ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {passwordNotice.text}
                  </p>
                )}

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
                  >
                    {savingPassword && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Cập nhật mật khẩu</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </div>

      {/* Workspace Summary & Preferences Table */}
      <section
        aria-labelledby="settings-workspace-heading"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 id="settings-workspace-heading" className="text-base font-semibold text-slate-900">
              Thông tin không gian ghi chú &amp; Tùy chỉnh
            </h3>
            <p className="text-xs text-slate-500">
              Tổng hợp số liệu hiện tại và thiết lập phân loại tự động
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('all', 'all')}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
          >
            Quản lý vùng &amp; hashtag →
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="divide-y divide-slate-100 text-sm">
            {workspaceRows.map((row) => (
              <div key={row.label} className="flex items-center justify-between py-2.5">
                <span className="text-slate-600">{row.label}</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  Tự động chuyển vùng theo #hashtag
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Khi lưu hoặc thêm #hashtag khớp quy tắc, ghi chú sẽ tự động chuyển sang vùng tương ứng.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoRouteByHashtag}
                onClick={() => onToggleAutoRoute(!autoRouteByHashtag)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  autoRouteByHashtag ? 'bg-blue-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    autoRouteByHashtag ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-600">Các vùng hiện có</p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                {regions.length > 0 ? regions.join(' · ') : 'Chưa có vùng nào'}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
