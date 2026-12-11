// /api/crowd — the "Crowdsource" box (people reporting "No power" / "Power is on").
//
//   GET  -> list of reports from the last 8 hours
//   POST -> add a report. Body: { key: 'lahug', name: 'Lahug', status: 'off' | 'on', note: 'optional' }
//
// Reports are stored as rows in 'crowd.jsonl' (Upstash Redis on Vercel, a local file in dev).
// See lib/store.js for how storage works.
import { appendRow, readRows, pruneRows, clientId, cleanText } from '../lib/store.js';
import { jsonOut, postedJson } from '../lib/http.js';

const FILE = 'crowd.jsonl';
const WINDOW_SEC = 8 * 3600;   // reports shown on the page (must be >= CROWD_OFF_HOURS in config.js)
const DOUBLE_TAP_SEC = 3;      // only blocks accidental double-taps
const KEEP_SEC = 7 * 86400;    // how long reports are kept

export default async function handler(req, res) {
  // Current time in Unix seconds (all timestamps in this project are in seconds).
  const now = Math.floor(Date.now() / 1000);

  // ----- GET: return recent reports, newest first, max 500 -----
  if (req.method === 'GET') {
    const recent = (await readRows(FILE, now - WINDOW_SEC)).sort((a, b) => b.ts - a.ts);
    return jsonOut(res, 200, {
      now,
      windowMin: WINDOW_SEC / 60,
      reports: recent.slice(0, 500).map((r) => ({ key: r.key, name: r.name, status: r.status, note: r.note ?? '', ts: r.ts })),
    });
  }

  // ----- POST: add a new report -----
  // postedJson() sends the error response itself and returns null if the body is bad, so we just stop.
  const input = postedJson(req, res);
  if (!input) return;
  // Validate input. key must be the barangay's map key (lowercase letters/numbers only),
  // status must be exactly 'off' or 'on'. Anything else is rejected with 400.
  const key = typeof input.key === 'string' ? input.key : '';
  const status = typeof input.status === 'string' ? input.status : '';
  if (!/^[a-z0-9]{1,60}$/.test(key) || !['off', 'on'].includes(status)) return jsonOut(res, 400, { error: 'Invalid report' });
  // cleanText() trims extra spaces and cuts the text to a max length.
  const name = cleanText(input.name, 60) || key;
  const note = cleanText(input.note, 100);

  // Anti double-tap: if this same device already reported this same barangay in the last 3 seconds,
  // pretend it worked but don't save a duplicate. (clientId = anonymous hashed IP, see lib/store.js)
  const me = clientId(req);
  const recent = await readRows(FILE, now - DOUBLE_TAP_SEC);
  if (recent.some((r) => (r.cid ?? '') === me && r.key === key)) return jsonOut(res, 200, { ok: true });

  // Save the report. appendRow returns false if storage failed.
  if (!(await appendRow(FILE, { ts: now, key, name, status, note, cid: me }))) {
    return jsonOut(res, 500, { error: 'Could not save the report. Is Upstash Redis connected to this project?' });
  }
  // Housekeeping: delete reports older than 7 days so storage doesn't grow forever.
  await pruneRows(FILE, now - KEEP_SEC);
  jsonOut(res, 200, { ok: true });
}
