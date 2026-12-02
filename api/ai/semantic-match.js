import { semanticMatchNotesWithGemini } from '../../server/geminiService.js';
import { readJsonBody, sendJson } from '../_http.js';

/**
 * @param {any} req
 * @param {any} res
 */
export default async function handler(req, res) {
  try {
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendJson(res, 405, { error: 'Method Not Allowed' });
      return;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, { error: 'Dữ liệu gửi lên vượt quá giới hạn cho phép.' });
        return;
      }
      sendJson(res, 400, { error: 'Dữ liệu JSON gửi lên không hợp lệ.' });
      return;
    }

    const result = await semanticMatchNotesWithGemini(body);
    sendJson(res, result.status, result.payload);
  } catch (err) {
    console.error('[api/ai/semantic-match] Unexpected handler error:', err);
    sendJson(res, 500, {
      error: 'Không thể xử lý tìm kiếm ngữ nghĩa trên máy chủ. Vui lòng thử lại sau.',
      code: 'SERVERLESS_ERROR',
    });
  }
}
