import { appendRow, readRows, pruneRows, clientId, cleanText } from '../lib/store.js';
import { jsonOut, postedJson } from '../lib/http.js';

const FILE = 'crowd.jsonl';
const WINDOW_SEC = 8 * 3600;
const DOUBLE_TAP_SEC = 3;
const KEEP_SEC = 7 * 86400;

export default async function handler(req, res) {
  const now = Math.floor(Date.now() / 1000);

  if (req.method === 'GET') {
    const recent = (await readRows(FILE, now - WINDOW_SEC)).sort((a, b) => b.ts - a.ts);
    return jsonOut(res, 200, {
      now,
      windowMin: WINDOW_SEC / 60,
      reports: recent.slice(0, 500).map((r) => ({ key: r.key, name: r.name, status: r.status, note: r.note ?? '', ts: r.ts })),
    });
  }

  const input = postedJson(req, res);
  if (!input) return;
  const key = typeof input.key === 'string' ? input.key : '';
  const status = typeof input.status === 'string' ? input.status : '';
  if (!/^[a-z0-9]{1,60}$/.test(key) || !['off', 'on'].includes(status)) return jsonOut(res, 400, { error: 'Invalid report' });
  const name = cleanText(input.name, 60) || key;
  const note = cleanText(input.note, 100);

  const me = clientId(req);
  const recent = await readRows(FILE, now - DOUBLE_TAP_SEC);
  if (recent.some((r) => (r.cid ?? '') === me && r.key === key)) return jsonOut(res, 200, { ok: true });

  if (!(await appendRow(FILE, { ts: now, key, name, status, note, cid: me }))) {
    return jsonOut(res, 500, { error: 'Could not save the report. Is Upstash Redis connected to this project?' });
  }
  await pruneRows(FILE, now - KEEP_SEC);
  jsonOut(res, 200, { ok: true });
}
