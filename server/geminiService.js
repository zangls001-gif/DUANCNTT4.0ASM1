import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const PRIMARY_TIMEOUT_MS = 18000;
const FALLBACK_TIMEOUT_MS = 15000;

/** @returns {GoogleGenAI | null} */
export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/** @returns {boolean} */
export function isGeminiConfigured() {
  return Boolean(getGeminiClient());
}

/**
 * @template T
 * @param {string | undefined} rawText
 * @param {T} fallback
 * @returns {T}
 */
function parseModelJson(rawText, fallback) {
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return fallback;
  return JSON.parse(cleaned);
}

/**
 * @param {unknown} err
 * @returns {{ status: number; message: string; code: string }}
 */
function mapGeminiError(err) {
  const errObj = err && typeof err === 'object' ? /** @type {{ status?: number; message?: string }} */ (err) : {};
  const rawMessage = err instanceof Error ? err.message : String(errObj.message ?? err);
  const httpStatus = typeof errObj.status === 'number' ? errObj.status : undefined;
  console.error('[Gemini AI Error]', httpStatus ?? '', rawMessage);
  const lower = rawMessage.toLowerCase();

  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied')
  ) {
    return {
      status: 401,
      code: 'AUTH_ERROR',
      message:
        'Khóa API Gemini không hợp lệ hoặc chưa được cấp quyền. Vui lòng kiểm tra GEMINI_API_KEY trong Settings > Secrets (AI Studio) hoặc Environment Variables (Vercel).',
    };
  }
  if (httpStatus === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RATE_LIMIT',
      message: 'Đã vượt quá giới hạn lượt gọi Gemini API hiện tại. Vui lòng đợi một lát rồi thử lại.',
    };
  }
  if (httpStatus === 404 || lower.includes('not_found')) {
    return {
      status: 502,
      code: 'MODEL_NOT_FOUND',
      message: 'Mô hình AI được yêu cầu hiện không khả dụng với khóa API hiện tại. Vui lòng thử lại sau.',
    };
  }
  if (
    httpStatus === 503 ||
    lower.includes('timeout') ||
    lower.includes('unavailable') ||
    lower.includes('fetch failed') ||
    lower.includes('network') ||
    lower.includes('enotfound') ||
    lower.includes('etimedout')
  ) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Dịch vụ Gemini AI đang tạm bận hoặc phản hồi chậm. Vui lòng thử lại sau vài giây.',
    };
  }
  return {
    status: 500,
    code: `UPSTREAM_${httpStatus ?? 'UNKNOWN'}`,
    message: 'Không thể xử lý yêu cầu AI vào lúc này. Các chức năng ghi chú cá nhân vẫn hoạt động bình thường.',
  };
}

/**
 * @template T
 * @param {Promise<T>} promise
 * @param {number} ms
 * @returns {Promise<T>}
 */
function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Request timeout while waiting for Gemini AI'));
    }, ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/** @param {unknown} err */
function shouldFallbackToLite(err) {
  const errObj = err && typeof err === 'object' ? /** @type {{ status?: number; message?: string }} */ (err) : {};
  const status = errObj.status;
  const msg = (errObj.message ?? '').toLowerCase();
  return (
    status === 503 ||
    status === 500 ||
    status === 429 ||
    status === 404 ||
    msg.includes('timeout') ||
    msg.includes('unavailable') ||
    msg.includes('not_found') ||
    msg.includes('fetch failed') ||
    msg.includes('network')
  );
}

/**
 * @template T
 * @param {(model: string, thinkingLevel: ThinkingLevel) => Promise<T>} runner
 * @returns {Promise<T>}
 */
async function generateWithFallback(runner) {
  try {
    return await withTimeout(runner('gemini-4-hydrogen', ThinkingLevel.LOW), PRIMARY_TIMEOUT_MS);
  } catch (err) {
    if (shouldFallbackToLite(err)) {
      return await withTimeout(runner('gemini-3.1-flash-lite', ThinkingLevel.MINIMAL), FALLBACK_TIMEOUT_MS);
    }
    throw err;
  }
}

/**
 * @param {unknown} rawBody
 * @returns {Promise<{ status: number; payload: Record<string, unknown> }>}
 */
export async function semanticMatchNotesWithGemini(rawBody) {
  const body =
    rawBody && typeof rawBody === 'object'
      ? /** @type {{ query?: unknown; notes?: Array<{ id: string; title: string; category: string; tags: string[]; excerpt: string }> }} */ (
          rawBody
        )
      : {};
  const query = typeof body.query === 'string' ? body.query.trim() : '';
  const rawNotes = Array.isArray(body.notes) ? body.notes.slice(0, 50) : [];

  if (!query || query.length < 2) {
    return {
      status: 400,
      payload: { error: 'Vui lòng nhập từ khóa hoặc chủ đề cần tìm theo ý nghĩa.' },
    };
  }

  if (rawNotes.length === 0) {
    return { status: 200, payload: { matches: [] } };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 503,
      payload: {
        error:
          'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa trong Settings > Secrets (AI Studio) hoặc Environment Variables (Vercel).',
      },
    };
  }

  const notesCatalog = rawNotes
    .map(
      (n, idx) =>
        `[${idx + 1}] id="${n.id}" | danh_muc="${n.category}" | tags="${(n.tags || []).join(', ')}" | tieu_de="${n.title}" | tom_tat="${(n.excerpt || '').slice(0, 220)}"`
    )
    .join('\n');

  try {
    const response = await generateWithFallback((model, thinkingLevel) =>
      ai.models.generateContent({
        model,
        contents: `Người dùng muốn tìm các ghi chú liên quan đến chủ đề/ý nghĩa: "${query}".\n\nDanh sách ghi chú hiện có:\n${notesCatalog}\n\nHãy chọn các ghi chú phù hợp nhất về mặt ngữ nghĩa hoặc chủ đề (kể cả khi dùng từ đồng nghĩa hoặc cách diễn đạt khác), xếp theo độ phù hợp giảm dần.`,
        config: {
          systemInstruction:
            'Bạn là bộ máy tìm kiếm ngữ nghĩa cho ứng dụng ghi chú tiếng Việt NoteFlow. Chỉ trả về các id có trong danh sách đầu vào, kèm lý do ngắn gọn dưới 15 từ bằng tiếng Việt. Nếu không có ghi chú nào liên quan, trả về mảng rỗng [].',
          thinkingConfig: { thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING, description: 'ID chính xác của ghi chú phù hợp.' },
                    reason: { type: Type.STRING, description: 'Lý do liên quan ngắn gọn bằng tiếng Việt.' },
                  },
                  required: ['id', 'reason'],
                },
              },
            },
            required: ['matches'],
          },
        },
      })
    );

    const validIds = new Set(rawNotes.map((n) => n.id));
    const parsed = parseModelJson(response.text, /** @type {{ matches?: Array<{ id?: string; reason?: string }> }} */ ({ matches: [] }));
    const matches = Array.isArray(parsed.matches)
      ? parsed.matches
          .filter((m) => Boolean(m?.id && validIds.has(m.id)))
          .map((m) => ({
            id: /** @type {string} */ (m.id),
            reason:
              typeof m.reason === 'string' && m.reason.trim()
                ? m.reason.trim()
                : 'Liên quan theo chủ đề tìm kiếm',
          }))
      : [];

    return { status: 200, payload: { matches } };
  } catch (err) {
    const mapped = mapGeminiError(err);
    return {
      status: mapped.status,
      payload: { error: mapped.message, code: mapped.code },
    };
  }
}

/**
 * @param {unknown} rawBody
 * @returns {Promise<{ status: number; payload: Record<string, unknown> }>}
 */
export async function analyzeNoteWithGemini(rawBody) {
  const body =
    rawBody && typeof rawBody === 'object'
      ? /** @type {{ action?: string; title?: unknown; content?: unknown; existingCategories?: unknown }} */ (rawBody)
      : {};
  const action = body.action;
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const content = typeof body.content === 'string' ? body.content.trim() : '';
  const existingCategories = Array.isArray(body.existingCategories)
    ? body.existingCategories.filter((c) => typeof c === 'string' && c.trim().length > 0).slice(0, 15)
    : [];

  if (!action || !['summarize', 'smart-title', 'categorize', 'extract-tasks'].includes(action)) {
    return { status: 400, payload: { error: 'Loại tác vụ AI không hợp lệ.' } };
  }

  if (!content || content.length < 10) {
    return {
      status: 400,
      payload: {
        error: 'Nội dung ghi chú quá ngắn hoặc đang trống. Vui lòng nhập ít nhất 10 ký tự trước khi phân tích.',
      },
    };
  }

  if (content.length > 20000) {
    return {
      status: 400,
      payload: {
        error: 'Nội dung ghi chú vượt quá giới hạn 20.000 ký tự cho mỗi lần phân tích.',
      },
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 503,
      payload: {
        error:
          'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa trong Settings > Secrets (AI Studio) hoặc Environment Variables (Vercel).',
      },
    };
  }

  const noteContext = `Tiêu đề hiện tại: ${title || '(Chưa có tiêu đề)'}\n\nNội dung ghi chú:\n${content}`;

  try {
    if (action === 'summarize') {
      const response = await generateWithFallback((model, thinkingLevel) =>
        ai.models.generateContent({
          model,
          contents: `Hãy tóm tắt ghi chú sau đây bằng tiếng Việt rõ ràng, súc tích:\n\n${noteContext}`,
          config: {
            systemInstruction:
              'Bạn là trợ lý quản lý ghi chú cá nhân NoteFlow. Luôn trả lời bằng tiếng Việt tự nhiên, chuyên nghiệp, bám sát nội dung gốc, không bịa đặt thông tin.',
            thinkingConfig: { thinkingLevel },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: {
                  type: Type.STRING,
                  description: 'Đoạn tóm tắt ngắn gọn 2-3 câu về ý chính của ghi chú.',
                },
                keyPoints: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Tối đa 4 gạch đầu dòng các ý quan trọng nhất.',
                },
              },
              required: ['summary', 'keyPoints'],
            },
          },
        })
      );
      const parsed = parseModelJson(response.text, /** @type {{ summary?: string; keyPoints?: string[] }} */ ({}));
      return {
        status: 200,
        payload: {
          action,
          data: {
            summary: typeof parsed.summary === 'string' ? parsed.summary : '',
            keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
          },
        },
      };
    }

    if (action === 'smart-title') {
      const response = await generateWithFallback((model, thinkingLevel) =>
        ai.models.generateContent({
          model,
          contents: `Phân tích nội dung ghi chú sau và đề xuất đúng 3 tiêu đề tiếng Việt ngắn gọn, rõ nghĩa, dễ tìm kiếm:\n\n${noteContext}`,
          config: {
            systemInstruction:
              'Bạn là trợ lý đặt tiêu đề ghi chú. Trả về đúng 3 phương án tiêu đề khác nhau (ngắn gọn dưới 12 từ mỗi tiêu đề), không dùng dấu ngoặc kép thừa.',
            thinkingConfig: { thinkingLevel },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                titles: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Danh sách đúng 3 tiêu đề tiếng Việt phù hợp nhất.',
                },
              },
              required: ['titles'],
            },
          },
        })
      );
      const parsed = parseModelJson(response.text, /** @type {{ titles?: string[] }} */ ({}));
      const titles = Array.isArray(parsed.titles) ? parsed.titles.slice(0, 3) : [];
      return {
        status: 200,
        payload: { action, data: { titles } },
      };
    }

    if (action === 'categorize') {
      const catHint =
        existingCategories.length > 0
          ? `Ưu tiên chọn trong các danh mục hiện có nếu phù hợp (${existingCategories.join(', ')}), hoặc đề xuất 1 danh mục mới ngắn gọn bằng tiếng Việt.`
          : 'Đề xuất 1 danh mục ngắn gọn bằng tiếng Việt (ví dụ: Học tập, Công nghệ, Lập trình, Kế hoạch, Ý tưởng, Công việc).';

      const response = await generateWithFallback((model, thinkingLevel) =>
        ai.models.generateContent({
          model,
          contents: `Phân loại ghi chú sau và gợi ý tối đa 5 từ khóa (Tags) ngắn gọn.\n${catHint}\n\n${noteContext}`,
          config: {
            systemInstruction:
              'Bạn là trợ lý phân loại tri thức cá nhân. Tags cần ngắn gọn (1-3 từ, viết thường hoặc chuẩn hóa, không có dấu #). Tối đa 5 tags.',
            thinkingConfig: { thinkingLevel },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                category: {
                  type: Type.STRING,
                  description: 'Tên 1 danh mục phù hợp nhất.',
                },
                tags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Tối đa 5 từ khóa tags liên quan.',
                },
              },
              required: ['category', 'tags'],
            },
          },
        })
      );
      const parsed = parseModelJson(response.text, /** @type {{ category?: string; tags?: string[] }} */ ({}));
      const tags = Array.isArray(parsed.tags)
        ? parsed.tags
            .map((t) => String(t).replace(/^#/, '').trim())
            .filter(Boolean)
            .slice(0, 5)
        : [];
      return {
        status: 200,
        payload: {
          action,
          data: {
            category:
              typeof parsed.category === 'string' && parsed.category.trim() ? parsed.category.trim() : 'Chung',
            tags,
          },
        },
      };
    }

    const response = await generateWithFallback((model, thinkingLevel) =>
      ai.models.generateContent({
        model,
        contents: `Trích xuất các công việc cần làm, hành động cụ thể hoặc mục tiêu xuất hiện trong ghi chú sau:\n\n${noteContext}`,
        config: {
          systemInstruction:
            'Bạn là trợ lý trích xuất đầu việc (Action Items). Mỗi đầu việc cần viết dạng câu mệnh lệnh/hành động ngắn gọn bằng tiếng Việt. Nếu ghi chú không có công việc cụ thể nào, trả về mảng rỗng [].',
          thinkingConfig: { thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tasks: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Danh sách các đầu việc cụ thể trích xuất từ ghi chú.',
              },
            },
            required: ['tasks'],
          },
        },
      })
    );
    const parsed = parseModelJson(response.text, /** @type {{ tasks?: string[] }} */ ({}));
    const tasks = Array.isArray(parsed.tasks)
      ? parsed.tasks
          .map((t) => String(t).trim())
          .filter(Boolean)
          .slice(0, 12)
      : [];
    return {
      status: 200,
      payload: { action, data: { tasks } },
    };
  } catch (err) {
    const mapped = mapGeminiError(err);
    return {
      status: mapped.status,
      payload: { error: mapped.message, code: mapped.code },
    };
  }
}
