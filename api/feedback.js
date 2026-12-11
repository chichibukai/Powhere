// POST /api/feedback — saves a 1-5 star rating from the "Rate this app" popup.
// Body: { stars: 1..5, round: 'eval-1', device: 'mobile' | 'desktop' }
// Ratings are viewed on the admin page /results (lib/pages.js).
import { appendRow, readRows, clientId } from '../lib/store.js';
import { jsonOut, postedJson } from '../lib/http.js';

const FILE = 'feedback.jsonl';

export default async function handler(req, res) {
  const input = postedJson(req, res);
  if (!input) return;
  // Turn stars into a whole number; reject anything outside 1-5.
  const n = Number(input.stars);
  const stars = Number.isFinite(n) ? Math.trunc(n) : 0;
  if (stars < 1 || stars > 5) return jsonOut(res, 400, { error: 'Please pick 1 to 5 stars.' });

  // 'round' groups ratings by evaluation round (set in public/assets/js/config.js). Fall back to 'eval-1' if invalid.
  const round = typeof input.round === 'string' && /^[a-z0-9-]{1,20}$/.test(input.round) ? input.round : 'eval-1';
  const device = ['mobile', 'desktop'].includes(input.device) ? input.device : 'unknown';

  const me = clientId(req);
  const now = Math.floor(Date.now() / 1000);
  // Spam limit: max 5 ratings per device per hour.
  const recent = (await readRows(FILE, now - 3600)).filter((r) => (r.cid ?? '') === me);
  if (recent.length >= 5) return jsonOut(res, 429, { error: 'Too many ratings. Please try again later.' });

  if (!(await appendRow(FILE, { ts: now, round, stars, device, cid: me }))) {
    return jsonOut(res, 500, { error: 'Could not save rating. Is Upstash Redis connected to this project?' });
  }
  jsonOut(res, 200, { ok: true });
}
