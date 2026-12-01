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

export async function analyzeNoteWithAi(payload: AnalyzeNotePayload): Promise<AiAnalyzeResponse> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Thiết bị đang ngoại tuyến. Vui lòng kết nối Internet để sử dụng Trợ lý AI.');
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 28000);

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
    const serverErr = typeof body.error === 'string' && body.error.trim()
      ? body.error
      : `Yêu cầu AI thất bại (mã lỗi ${response.status}).`;
    throw new Error(serverErr);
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
  const timeoutId = window.setTimeout(() => controller.abort(), 20000);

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
    const serverErr = typeof body.error === 'string' && body.error.trim()
      ? body.error
      : `Tìm kiếm ngữ nghĩa thất bại (mã lỗi ${response.status}).`;
    throw new Error(serverErr);
  }

  return Array.isArray(body.matches) ? (body.matches as SemanticMatchItem[]) : [];
}
