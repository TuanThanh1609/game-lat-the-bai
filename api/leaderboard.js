/**
 * leaderboard.js
 * Vercel Serverless Function — GET /api/leaderboard?period=day|week|all
 *
 * Trả top 10 người chơi thắng, filter theo Ngày / Tuần / Tất cả.
 * Mask phone → 091***5678
 *
 * Env vars cần set trên Vercel Dashboard:
 *   NOCODB_BASE_URL  — https://nocodb.smax.in/api/v2
 *   NOCODB_TABLE_ID  — m20x4pkcae7g5ny
 *   NOCODB_TOKEN    — qEV0I3737qwo241Bvmi-L2pGSJ-kR5ih7zh4vdRP
 */

// ─── Helpers ────────────────────────────────────────────────────

/** Trả YYYY-MM-DD của start-of-day UTC+7 */
function getStartOfTodayUTC7() {
  return new Date()
    .toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' })
    .split(',')[0]
    .trim()
    .replace(/\//g, '-');
}

/** Trả YYYY-MM-DD của 7 ngày trước UTC+7 */
function get7DaysAgoUTC7() {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d.toISOString().split('T')[0];
}

/** Mask phone: 091***5678 */
function maskPhone(phone) {
  if (!phone || typeof phone !== 'string') return '***';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 6) return '***';
  return `${digits.slice(0, 3)}***${digits.slice(-4)}`;
}

// ─── Handler ──────────────────────────────────────────────────

export default async function handler(req, res) {
  // Method guard
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  // Parse period
  const period = req.query?.period ?? 'all';
  if (!['day', 'week', 'all'].includes(period)) {
    return res.status(400).json({ error: 'Invalid period. Use: day | week | all' });
  }

  // Build NocoDB filter
  const filters = [{ field: 'status', op: 'eq', value: 'win' }];

  if (period === 'day') {
    const start = getStartOfTodayUTC7();
    filters.push({ field: 'played_at', op: 'gte', value: start });
    console.log(`[leaderboard] period=day, start=${start}`);
  } else if (period === 'week') {
    const start = get7DaysAgoUTC7();
    filters.push({ field: 'played_at', op: 'gte', value: start });
    console.log(`[leaderboard] period=week, start=${start}`);
  } else {
    console.log('[leaderboard] period=all — no date filter');
  }

  const whereParam = encodeURIComponent(JSON.stringify(filters));

  // Build request
  const baseUrl = process.env.NOCODB_BASE_URL;
  const tableId  = process.env.NOCODB_TABLE_ID;
  const token    = process.env.NOCODB_TOKEN;

  if (!baseUrl || !tableId || !token) {
    console.error('[leaderboard] Missing env vars');
    return res.status(500).json({ error: 'Server configuration error' });
  }

  const url = `${baseUrl}/tables/${tableId}/records?` + new URLSearchParams({
    where: whereParam,
    sort: 'score',
    order: 'desc',
    limit: '10',
    offset: '0',
    fields: 'phone,score,moves,time_seconds,matched_pairs,played_at',
  }).toString();

  console.log('[leaderboard] Request URL:', url);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { 'xc-token': token },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[leaderboard] NocoDB error:', response.status, errorText);
      return res.status(500).json({ error: 'Failed to fetch leaderboard', detail: errorText });
    }

    const json = await response.json();
    const rawList = json?.data ?? json?.list ?? [];
    console.log(`[leaderboard] Raw records: ${rawList.length}`);

    // Transform: mask phone + format rank
    const leaderboard = rawList.map((player, index) => ({
      rank:          index + 1,
      phone:         maskPhone(player.phone),
      score:         Number(player.score) || 0,
      moves:         Number(player.moves) || null,
      time_seconds:  Number(player.time_seconds) || null,
      matched_pairs: Number(player.matched_pairs) || null,
      played_at:     player.played_at ?? null,
    }));

    return res.status(200).json({
      success: true,
      period,
      total: leaderboard.length,
      data: leaderboard,
    });

  } catch (err) {
    console.error('[leaderboard] Exception:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
