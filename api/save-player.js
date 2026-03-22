/**
 * save-player.js
 * Vercel Serverless Function — POST /api/save-player
 *
 * Lưu kết quả người chơi lên NocoDB (serverless proxy — token không bao giờ lộ phía client)
 *
 * Env vars cần set trên Vercel Dashboard:
 *   NOCODB_BASE_URL  — https://nocodb.smax.in/api/v2
 *   NOCODB_TABLE_ID  — m20x4pkcae7g5ny
 *   NOCODB_TOKEN    — qEV0I3737qwo241Bvmi-L2pGSJ-kR5ih7zh4vdRP
 */

export default async function handler(req, res) {
  // ─── 1. Method guard ──────────────────────────────────────────────
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  // ─── 2. Extract body ─────────────────────────────────────────────
  const {
    phone, score, moves, time_seconds, matched_pairs, status,
    fbpageid, fbid, fb_name, fbadid,
  } = req.body ?? {};

  // ─── 3. Validate required fields ────────────────────────────────
  const errors = [];
  if (!phone)              errors.push('phone is required');
  if (score === undefined)   errors.push('score is required');
  if (!status)             errors.push('status is required');
  if (status && !['win', 'lose'].includes(status)) {
    errors.push('status must be "win" or "lose"');
  }
  if (typeof score !== 'number' || score < 0) {
    errors.push('score must be a non-negative number');
  }

  if (errors.length > 0) {
    console.warn('[save-player] Validation failed:', errors);
    return res.status(400).json({ error: 'Validation failed', details: errors });
  }

  // ─── 4. Build payload ────────────────────────────────────────
  const payload = {
    phone: String(phone).trim(),
    score: Number(score),
    status: status.trim().toLowerCase(),
    ...(moves !== undefined && { moves: Number(moves) }),
    ...(time_seconds !== undefined && { time_seconds: Number(time_seconds) }),
    ...(matched_pairs !== undefined && { matched_pairs: Number(matched_pairs) }),
    ...(fbpageid !== undefined && { fbpageid: String(fbpageid).trim() }),
    ...(fbid !== undefined && { fbid: String(fbid).trim() }),
    ...(fb_name !== undefined && { fb_name: String(fb_name).trim() }),
    ...(fbadid !== undefined && { fbadid: String(fbadid).trim() }),
    // played_at: now UTC+7
    played_at: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }),
  };

  console.log('[save-player] Payload:', JSON.stringify(payload));

  // ─── 5. Call NocoDB ───────────────────────────────────────────
  const baseUrl = process.env.NOCODB_BASE_URL;
  const tableId = process.env.NOCODB_TABLE_ID;
  const token   = process.env.NOCODB_TOKEN;

  if (!baseUrl || !tableId || !token) {
    console.error('[save-player] Missing env vars');
    return res.status(500).json({ error: 'Server configuration error' });
  }

  const url = `${baseUrl}/tables/${tableId}/records`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xc-token': token,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[save-player] NocoDB error:', response.status, errorText);
      return res.status(500).json({ error: 'Failed to save player result', detail: errorText });
    }

    const data = await response.json();
    console.log('[save-player] Success:', JSON.stringify(data));
    return res.status(200).json({ success: true, message: 'Player result saved', data });

  } catch (err) {
    console.error('[save-player] Exception:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
