import { semanticMatchNotesWithGemini } from '../../server/geminiService';
import { readJsonBody, sendJson, type VercelNodeRequest, type VercelNodeResponse } from '../_http';

export default async function handler(req: VercelNodeRequest, res: VercelNodeResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  let body: unknown;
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
}
