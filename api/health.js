import { isGeminiConfigured } from '../server/geminiService.js';
import { sendJson } from './_http.js';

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

    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      sendJson(res, 405, { error: 'Method Not Allowed' });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      aiConfigured: isGeminiConfigured(),
    });
  } catch (err) {
    console.error('[api/health] Unexpected error:', err);
    sendJson(res, 500, {
      ok: false,
      error: 'Không thể kiểm tra trạng thái máy chủ.',
    });
  }
}
