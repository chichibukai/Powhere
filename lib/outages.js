import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const API = process.env.OUTAGES_API || 'https://eulclavie.com/demowebsites/veco-outage/outages.json';
const CACHE_TTL = 60;
const TYPES = ['rotational', 'emergency', 'maintenance'];
const CACHE_FILE = path.join(os.tmpdir(), 'cebu_brownout_cache.json');

const isObj = (v) => v !== null && typeof v === 'object';

const isEmpty = (v) =>
  v == null || v === false || v === 0 || v === '' || v === '0' ||
  (Array.isArray(v) && v.length === 0) || (isObj(v) && !Array.isArray(v) && Object.keys(v).length === 0);

const toList = (d) => (Array.isArray(d) ? d : isObj(d) ? Object.values(d) : null);

function readCache() {
  try {
    const st = fs.statSync(CACHE_FILE);
    const events = toList(JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')));
    return events ? { events, updated: Math.floor(st.mtimeMs / 1000) } : null;
  } catch {
    return null;
  }
}

let inflight = null;

async function refresh() {
  try {
    const res = await fetch(`${API}?v=${Math.floor(Date.now() / 1000)}`, {
      signal: AbortSignal.timeout(15000),
      redirect: 'follow',
      headers: { 'User-Agent': 'CebuBrownoutTracker/1.0' },
    });
    if (res.status === 200) {
      const raw = await res.text();
      const events = toList(JSON.parse(raw));
      if (events) {
        try { fs.writeFileSync(CACHE_FILE, raw); } catch {}
        return { events, updated: Math.floor(Date.now() / 1000), stale: false };
      }
    }
  } catch {}
  const old = readCache();
  return old ? { ...old, stale: true } : null;
}

export async function fetchOutages() {
  const cached = readCache();
  if (cached && Math.floor(Date.now() / 1000) - cached.updated < CACHE_TTL) {
    return { ...cached, stale: false };
  }
  inflight ??= refresh().finally(() => { inflight = null; });
  return inflight;
}

export function isConfirmed(e) {
  if (!isEmpty(e.confirmed)) return true;
  return 'tentative' in e && e.tentative === false;
}

function cebuCityGroups(e) {
  const groups = Array.isArray(e.groups) ? e.groups : [];
  return groups.filter((g) =>
    isObj(g) && Array.isArray(g.areas) && String(g.label ?? '').toLowerCase().includes('cebu city'));
}

function fullTitle(e) {
  const title = String(e.title ?? '');
  if (!title.endsWith('...')) return title;
  const reason = String(e.reason ?? '');
  const purpose = reason.match(/Purpose:\s*([\s\S]*?)(?:\s*Source:|$)/)?.[1].trim();
  if (!purpose) return reason || title;
  return 'Scheduled maintenance: ' + purpose.charAt(0).toLowerCase() + purpose.slice(1);
}

export function normalizeOutages(events) {
  const out = [];
  const seen = new Set();
  for (const e of events) {
    if (!isObj(e) || isEmpty(e.date) || isEmpty(e.start) || isEmpty(e.end)) continue;
    if (!TYPES.includes(e.type) || e.status === 'cancelled') continue;
    if (!isConfirmed(e)) continue;
    const groups = cebuCityGroups(e);
    if (!groups.length) continue;

    const key = [e.id ?? '', e.date, e.start, e.end, e.type].join('|');
    if (seen.has(key)) continue;
    seen.add(key);

    out.push({
      id: e.id ?? null,
      type: e.type,
      title: fullTitle(e),
      date: e.date,
      start: e.start,
      end: e.end,
      confirmed: true,
      status: e.status ?? '',
      groups,
    });
  }
  return out;
}
