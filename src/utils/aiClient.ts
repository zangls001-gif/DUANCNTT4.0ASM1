import type {
  AiActionType,
  AiCategorizeResult,
  AiExtractTasksResult,
  AiSmartTitleResult,
  AiSummarizeResult,
} from '../types/note';

export interface AnalyzeNotePayload {
  action: AiActionType;
  title: string;
  content: string;
  existingCategories?: string[];
}

export type AiAnalyzeResponse =
  | { action: 'summarize'; data: AiSummarizeResult }
  | { action: 'smart-title'; data: AiSmartTitleResult }
  | { action: 'categorize'; data: AiCategorizeResult }
  | { action: 'extract-tasks'; data: AiExtractTasksResult };

export interface SemanticMatchNotePayload {
  id: string;
  title: string;
  category: string;
  tags: string[];
  excerpt: string;
}

export interface SemanticMatchItem {
  id: string;
  reason: string;
}

function formatAiHttpError(status: number, body: Record<string, unknown>, fallbackLabel: string): string {
  if (typeof body.error === 'string' && body.error.trim()) {
    return body.error;
  }
  if (status === 404) {
    return 'Không tìm thấy API xử lý AI (/api/ai/*) trên máy chủ hiện tại. Hãy đẩy mã nguồn mới nhất (gồm thư mục api/ và vercel.json) lên GitHub rồi cấu hình GEMINI_API_KEY và Redeploy.';
  }
  if (status === 502 || status === 504) {
    return 'Máy chủ AI phản hồi quá chậm hoặc tạm gián đoạn. Vui lòng thử lại sau vài giây.';
  }
  return `${fallbackLabel} (mã lỗi ${status}).`;
}

export async function analyzeNoteWithAi(payload: AnalyzeNotePayload): Promise<AiAnalyzeResponse> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Thiết bị đang ngoại tuyến. Vui lòng kết nối Internet để sử dụng Trợ lý AI.');
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 45000);

  let response: Response;
  try {
    response = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Yêu cầu AI phản hồi quá lâu. Vui lòng thử lại.');
    }
    throw new Error('Không thể kết nối đến máy chủ NoteFlow. Vui lòng thử lại sau.');
  } finally {
    window.clearTimeout(timeoutId);
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response
  }

  if (!response.ok) {
    throw new Error(formatAiHttpError(response.status, body, 'Yêu cầu AI thất bại'));
  }

  return body as unknown as AiAnalyzeResponse;
}

export async function semanticMatchNotesWithAi(
  query: string,
  notes: SemanticMatchNotePayload[]
): Promise<SemanticMatchItem[]> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Thiết bị đang ngoại tuyến. Vui lòng kết nối Internet để tìm theo ý nghĩa bằng AI.');
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 45000);

  let response: Response;
  try {
    response = await fetch('/api/ai/semantic-match', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, notes }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Tìm kiếm ngữ nghĩa phản hồi quá lâu. Vui lòng thử lại.');
    }
    throw new Error('Không thể kết nối đến máy chủ NoteFlow.');
  } finally {
    window.clearTimeout(timeoutId);
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    // ignore
  }

  if (!response.ok) {
    throw new Error(formatAiHttpError(response.status, body, 'Tìm kiếm ngữ nghĩa thất bại'));
  }

  return Array.isArray(body.matches) ? (body.matches as SemanticMatchItem[]) : [];
}
