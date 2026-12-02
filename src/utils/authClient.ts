import type { AuthUser, HashtagRule, Note } from '../types/note';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { DEFAULT_CATEGORIES, getDefaultGuestState, sanitizeNote } from './storage';

export interface AccountWorkspaceData {
  notes: Note[];
  regions: string[];
  hashtagRules: HashtagRule[];
}

export interface AuthSessionResponse {
  user: AuthUser | null;
  data?: AccountWorkspaceData;
}

const REQUEST_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'XMLHttpRequest',
};

function sanitizeWorkspaceData(raw: unknown): AccountWorkspaceData {
  const defaults = getDefaultGuestState(DEFAULT_CATEGORIES);
  if (!raw || typeof raw !== 'object') {
    return { ...defaults, hashtagRules: [] };
  }
  const obj = raw as Record<string, unknown>;
  const notes = Array.isArray(obj.notes)
    ? obj.notes.map(sanitizeNote).filter((n): n is Note => n !== null)
    : defaults.notes;
  const regions = Array.isArray(obj.regions)
    ? Array.from(
        new Set(
          obj.regions
            .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
            .map((r) => r.trim())
        )
      )
    : defaults.regions;
  const hashtagRules = Array.isArray(obj.hashtagRules)
    ? obj.hashtagRules.filter(
        (r): r is HashtagRule =>
          Boolean(
            r &&
              typeof r === 'object' &&
              typeof (r as HashtagRule).tag === 'string' &&
              typeof (r as HashtagRule).region === 'string'
          )
      )
    : [];

  return {
    notes,
    regions: regions.length > 0 ? regions : defaults.regions,
    hashtagRules,
  };
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const json = (await response.json()) as { error?: string };
    if (typeof json.error === 'string' && json.error.trim()) {
      return json.error;
    }
  } catch {
    // ignore non-json error body
  }
  return fallback;
}

function mapSupabaseUser(user: {
  id: string;
  email?: string;
  created_at?: string;
  last_sign_in_at?: string;
  user_metadata?: Record<string, unknown>;
}): AuthUser {
  const metaName =
    user.user_metadata && typeof user.user_metadata.name === 'string'
      ? user.user_metadata.name.trim()
      : '';
  const email = user.email ?? '';
  return {
    id: user.id,
    name: metaName || email.split('@')[0] || 'Người dùng',
    email,
    createdAt: user.created_at,
    lastSignInAt: user.last_sign_in_at,
  };
}

function formatSupabaseError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Email hoặc mật khẩu không chính xác.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'Email này đã được đăng ký tài khoản.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email chưa được xác nhận. Vui lòng kiểm tra hộp thư hoặc tắt Confirm email trên Supabase.';
  }
  if (lower.includes('new password should be different')) {
    return 'Mật khẩu mới phải khác mật khẩu hiện tại.';
  }
  if (lower.includes('rate limit')) {
    return 'Thao tác quá nhanh, vui lòng thử lại sau ít phút.';
  }
  if (lower.includes('noteflow_workspaces') && (lower.includes('schema cache') || lower.includes('does not exist'))) {
    return 'Đã kết nối Supabase, nhưng chưa có bảng "noteflow_workspaces". Hãy chạy đoạn SQL tạo bảng trong Supabase SQL Editor.';
  }
  return message;
}

async function loadSupabaseWorkspace(userId: string): Promise<AccountWorkspaceData> {
  const supabase = getSupabaseClient();
  const defaults = getDefaultGuestState(DEFAULT_CATEGORIES);
  if (!supabase) return { ...defaults, hashtagRules: [] };

  const { data, error } = await supabase
    .from('noteflow_workspaces')
    .select('notes, regions, hashtag_rules')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(formatSupabaseError(error.message));
  }

  if (!data) {
    return { ...defaults, hashtagRules: [] };
  }

  return sanitizeWorkspaceData({
    notes: data.notes,
    regions: data.regions,
    hashtagRules: data.hashtag_rules,
  });
}

async function saveSupabaseWorkspace(
  userId: string,
  workspace: AccountWorkspaceData
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const { error } = await supabase.from('noteflow_workspaces').upsert(
    {
      user_id: userId,
      notes: workspace.notes,
      regions: workspace.regions,
      hashtag_rules: workspace.hashtagRules,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error(formatSupabaseError(error.message));
  }
}

export function isUsingSupabaseBackend(): boolean {
  return isSupabaseConfigured;
}

export function subscribeAuthChanges(
  onUserUpdated: (user: AuthUser | null) => void
): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      onUserUpdated(null);
      return;
    }
    if ((event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') && session?.user) {
      onUserUpdated(mapSupabaseUser(session.user));
    }
  });
  return () => data.subscription.unsubscribe();
}

export async function fetchCurrentSession(): Promise<AuthSessionResponse> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data: sessionData, error } = await supabase.auth.getSession();
    if (error || !sessionData.session?.user) {
      return { user: null };
    }
    const authUser = mapSupabaseUser(sessionData.session.user);
    try {
      const workspace = await loadSupabaseWorkspace(authUser.id);
      return { user: authUser, data: workspace };
    } catch {
      const defaults = getDefaultGuestState(DEFAULT_CATEGORIES);
      return { user: authUser, data: { ...defaults, hashtagRules: [] } };
    }
  }

  const response = await fetch('/api/auth/me', {
    method: 'GET',
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  if (!response.ok) {
    return { user: null };
  }
  return (await response.json()) as AuthSessionResponse;
}

export async function registerAccount(payload: {
  name: string;
  email: string;
  password: string;
  initialData: AccountWorkspaceData;
}): Promise<{ user: AuthUser; data: AccountWorkspaceData; syncWarning?: string }> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data: signUpData, error } = await supabase.auth.signUp({
      email: payload.email,
      password: payload.password,
      options: {
        data: { name: payload.name },
      },
    });
    if (error) {
      throw new Error(formatSupabaseError(error.message));
    }
    if (!signUpData.user) {
      throw new Error('Không thể tạo tài khoản Supabase.');
    }
    if (!signUpData.session) {
      throw new Error(
        'Đăng ký thành công! Vui lòng xác nhận email trong hộp thư rồi đăng nhập để sử dụng.'
      );
    }
    const authUser = mapSupabaseUser(signUpData.user);
    let syncWarning: string | undefined;
    try {
      await saveSupabaseWorkspace(authUser.id, payload.initialData);
    } catch (syncErr) {
      syncWarning =
        syncErr instanceof Error
          ? syncErr.message
          : 'Đã tạo tài khoản nhưng chưa đồng bộ được dữ liệu ban đầu.';
    }
    return { user: authUser, data: payload.initialData, syncWarning };
  }

  const response = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'include',
    headers: REQUEST_HEADERS,
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Không thể đăng ký tài khoản.'));
  }
  return (await response.json()) as { user: AuthUser; data: AccountWorkspaceData };
}

export async function loginAccount(payload: {
  email: string;
  password: string;
}): Promise<{ user: AuthUser; data: AccountWorkspaceData }> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data: signInData, error } = await supabase.auth.signInWithPassword({
      email: payload.email,
      password: payload.password,
    });
    if (error) {
      throw new Error(formatSupabaseError(error.message));
    }
    if (!signInData.user) {
      throw new Error('Email hoặc mật khẩu không chính xác.');
    }
    const authUser = mapSupabaseUser(signInData.user);
    const workspace = await loadSupabaseWorkspace(authUser.id);
    return { user: authUser, data: workspace };
  }

  const response = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: REQUEST_HEADERS,
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Email hoặc mật khẩu không chính xác.'));
  }
  return (await response.json()) as { user: AuthUser; data: AccountWorkspaceData };
}

export async function updateAccountProfile(name: string): Promise<AuthUser> {
  const trimmedName = name.trim().slice(0, 60);
  if (!trimmedName) {
    throw new Error('Tên hiển thị không được để trống.');
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.auth.updateUser({
      data: { name: trimmedName },
    });
    if (error) {
      throw new Error(formatSupabaseError(error.message));
    }
    if (!data.user) {
      throw new Error('Không thể cập nhật thông tin tài khoản.');
    }
    return mapSupabaseUser(data.user);
  }

  const response = await fetch('/api/auth/profile', {
    method: 'PUT',
    credentials: 'include',
    headers: REQUEST_HEADERS,
    body: JSON.stringify({ name: trimmedName }),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Không thể cập nhật thông tin tài khoản.'));
  }
  const result = (await response.json()) as { user: AuthUser };
  return result.user;
}

export async function changeAccountPassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  if (!payload.currentPassword) {
    throw new Error('Vui lòng nhập mật khẩu hiện tại.');
  }
  if (payload.newPassword.length < 6 || payload.newPassword.length > 128) {
    throw new Error('Mật khẩu mới phải dài từ 6 đến 128 ký tự.');
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    const email = sessionData.session?.user?.email;
    if (!email) {
      throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    }

    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: payload.currentPassword,
    });
    if (verifyError) {
      throw new Error('Mật khẩu hiện tại không chính xác.');
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: payload.newPassword,
    });
    if (updateError) {
      throw new Error(formatSupabaseError(updateError.message));
    }
    return;
  }

  const response = await fetch('/api/auth/password', {
    method: 'PUT',
    credentials: 'include',
    headers: REQUEST_HEADERS,
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Không thể đổi mật khẩu lúc này.'));
  }
}

export async function logoutAccount(): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(error.message);
    }
    return;
  }

  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
    headers: REQUEST_HEADERS,
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Không thể đăng xuất lúc này.'));
  }
}

export async function saveAccountData(data: AccountWorkspaceData): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) {
      throw new Error('Phiên đăng nhập Supabase đã hết hạn.');
    }
    await saveSupabaseWorkspace(userId, data);
    return;
  }

  const response = await fetch('/api/account/data', {
    method: 'PUT',
    credentials: 'include',
    headers: REQUEST_HEADERS,
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Không thể đồng bộ dữ liệu lên tài khoản.'));
  }
}
