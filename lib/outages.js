// Fetches the VECO outage feed (cached 60s, stale fallback) and normalizes it to confirmed Cebu City events.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Source of the feed: found by opening the original outage website, pressing F12, and checking the Network tab
// (Fetch/XHR) to see which JSON file the page loads. It is not an official documented VECO API.
export const API = process.env.OUTAGES_API || 'https://eulclavie.com/demowebsites/veco-outage/outages.json';
// How long a fetched copy is considered fresh before we fetch again.
const CACHE_TTL = 60; // seconds
// Only these kinds of outages are shown on the tracker. Anything else in the feed is ignored.
const TYPES = ['rotational', 'emergency', 'maintenance'];
// Copy of the last good feed, saved in the server's temp folder. Used if the feed is down.
const CACHE_FILE = path.join(os.tmpdir(), 'cebu_brownout_cache.json');

// isObj(v) -> true if v is an object or array (but not null).
const isObj = (v) => v !== null && typeof v === 'object';

// PHP-style empty(): null, false, 0, '', '0', [] and {} all count as empty.
const isEmpty = (v) =>
  v == null || v === false || v === 0 || v === '' || v === '0' ||
  (Array.isArray(v) && v.length === 0) || (isObj(v) && !Array.isArray(v) && Object.keys(v).length === 0);

// toList(d) -> the feed may be an array OR an object like {"1": {...}, "2": {...}}.
// This always gives back an array of events (or null if it's neither).
const toList = (d) => (Array.isArray(d) ? d : isObj(d) ? Object.values(d) : null);

// readCache() -> { events, updated } from the saved copy, or null if there is none.
// 'updated' = when the file was last written (Unix seconds).
function readCache() {
  try {
    const st = fs.statSync(CACHE_FILE);
    const events = toList(JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')));
    return events ? { events, updated: Math.floor(st.mtimeMs / 1000) } : null;
  } catch {
    return null;
  }
}

// If several visitors ask at the same time while the cache is old, we only want ONE fetch
// to the source. 'inflight' holds that one running fetch so everyone waits on the same one.
let inflight = null;

// refresh() -> download the feed from the source.
//   Success      -> save it to the cache file, return { events, updated: now, stale: false }
//   Any failure  -> return the old cached copy marked stale: true (or null if no cache at all)
// The ?v=<timestamp> at the end of the URL stops the source's server from giving us an old copy.
// Gives up after 15 seconds.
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
        try { fs.writeFileSync(CACHE_FILE, raw); } catch { /* cache is optional */ }
        return { events, updated: Math.floor(Date.now() / 1000), stale: false };
      }
    }
  } catch { /* fall through to stale cache */ }
  const old = readCache();
  return old ? { ...old, stale: true } : null;
}

// fetchOutages() -> what the rest of the app calls.
// If the cache is younger than 60s, use it. Otherwise refresh (sharing one fetch, see 'inflight').
// `inflight ??= ...` means "only start a new fetch if one isn't already running".
export async function fetchOutages() {
  const cached = readCache();
  if (cached && Math.floor(Date.now() / 1000) - cached.updated < CACHE_TTL) {
    return { ...cached, stale: false };
  }
  inflight ??= refresh().finally(() => { inflight = null; });
  return inflight;
}

// isConfirmed(e) -> should this event count as a confirmed brownout?
// Yes if e.confirmed is truthy, OR if the feed explicitly says tentative: false.
export function isConfirmed(e) {
  if (!isEmpty(e.confirmed)) return true;
  return 'tentative' in e && e.tentative === false;
}

// Each event has 'groups' like { label: 'Cebu City', areas: ['Lahug', 'Apas', ...] }.
// This keeps only the groups whose label mentions Cebu City (we ignore Mandaue, Talisay, etc.).
function cebuCityGroups(e) {
  const groups = Array.isArray(e.groups) ? e.groups : [];
  return groups.filter((g) =>
    isObj(g) && Array.isArray(g.areas) && String(g.label ?? '').toLowerCase().includes('cebu city'));
}

// fullTitle(e) -> the feed cuts long titles with "...", but the whole sentence is still in
// e.reason after "Purpose:". Use that so the person can read all of it.
function fullTitle(e) {
  const title = String(e.title ?? '');
  if (!title.endsWith('...')) return title;
  const reason = String(e.reason ?? '');
  const purpose = reason.match(/Purpose:\s*([\s\S]*?)(?:\s*Source:|$)/)?.[1].trim();
  if (!purpose) return reason || title;
  return 'Scheduled maintenance: ' + purpose.charAt(0).toLowerCase() + purpose.slice(1);
}

// normalizeOutages(events) -> cleans the raw feed into the list the browser uses.
// An event is KEPT only if:
//   - it has a date, start and end time
//   - its type is rotational / emergency / maintenance, and it isn't cancelled
//   - it is confirmed (see isConfirmed)
//   - it has at least one Cebu City group
// Duplicates (same id + date + start + end + type) are dropped.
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
