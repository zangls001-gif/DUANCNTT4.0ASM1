import { isGeminiConfigured } from '../server/geminiService';
import { sendJson, type VercelNodeRequest, type VercelNodeResponse } from './_http';

export default async function handler(req: VercelNodeRequest, res: VercelNodeResponse): Promise<void> {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  sendJson(res, 200, {
    ok: true,
    aiConfigured: isGeminiConfigured(),
  });
}
