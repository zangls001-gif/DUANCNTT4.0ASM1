import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Lock, Mail, User, UserPlus, X } from 'lucide-react';

export type AuthModalMode = 'login' | 'register';

interface AuthModalProps {
  open: boolean;
  mode: AuthModalMode;
  hasGuestChanges: boolean;
  onModeChange: (mode: AuthModalMode) => void;
  onClose: () => void;
  onSubmitLogin: (payload: { email: string; password: string }) => Promise<void>;
  onSubmitRegister: (payload: {
    name: string;
    email: string;
    password: string;
    keepGuestNotes: boolean;
  }) => Promise<void>;
}

export function AuthModal({
  open,
  mode,
  hasGuestChanges,
  onModeChange,
  onClose,
  onSubmitLogin,
  onSubmitRegister,
}: AuthModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [keepGuestNotes, setKeepGuestNotes] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setPassword('');
    setConfirmPassword('');
    setKeepGuestNotes(true);
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const isRegister = mode === 'register';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Mật khẩu cần có ít nhất 6 ký tự.');
      return;
    }

    if (isRegister) {
      if (!name.trim()) {
        setErrorMessage('Vui lòng nhập tên hiển thị của bạn.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Mật khẩu xác nhận không khớp.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await onSubmitRegister({
          name: name.trim(),
          email: cleanEmail,
          password,
          keepGuestNotes: hasGuestChanges && keepGuestNotes,
        });
      } else {
        await onSubmitLogin({
          email: cleanEmail,
          password,
        });
      }
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Đã xảy ra lỗi. Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="auth-modal-title" className="text-lg font-bold text-slate-900">
              {isRegister ? 'Đăng ký tài khoản NoteFlow' : 'Đăng nhập NoteFlow'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              {isRegister
                ? 'Đăng ký để vào thẳng tài khoản, lưu dữ liệu lâu dài và tự động giữ đăng nhập khi tải lại trang.'
                : 'Đăng nhập để vào thẳng tài khoản của bạn và giữ phiên đăng nhập cho các lần truy cập sau.'}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="Đóng hộp thoại"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode switch tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            disabled={submitting}
            onClick={() => onModeChange('login')}
            className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
              !isRegister
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => onModeChange('register')}
            className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
              isRegister
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Đăng ký
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {isRegister && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-600">
                Tên hiển thị
              </label>
              <div className="relative mt-1">
                <User
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Minh Anh"
                  maxLength={60}
                  autoComplete="name"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-600">
              Email
            </label>
            <div className="relative mt-1">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@example.com"
                autoComplete="email"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-600">
              Mật khẩu
            </label>
            <div className="relative mt-1">
              <Lock
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                minLength={6}
                maxLength={128}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {isRegister && (
            <>
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-semibold text-slate-600"
                >
                  Xác nhận mật khẩu
                </label>
                <div className="relative mt-1">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu"
                    minLength={6}
                    maxLength={128}
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {hasGuestChanges && (
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={keepGuestNotes}
                    onChange={(e) => setKeepGuestNotes(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Lưu kèm các ghi chú bạn vừa chỉnh ở chế độ dùng thử</span>
                </label>
              )}
            </>
          )}

          <div className="pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : isRegister ? (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              ) : null}
              <span>
                {submitting
                  ? 'Đang xử lý...'
                  : isRegister
                    ? 'Tạo tài khoản & Lưu dữ liệu'
                    : 'Đăng nhập'}
              </span>
            </button>
          </div>
        </form>

        <div className="mt-4 border-t border-slate-100 pt-3 text-center">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            Tiếp tục dùng thử không cần tài khoản
          </button>
        </div>
      </div>
    </div>
  );
}
