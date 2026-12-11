import { TZ } from './config.js';

// utils.js — small helpers used everywhere.
//
// TIME IN THIS APP: most times are counted in MINUTES.
//   "minute of day"  0..1439  (0 = 12:00 AM, 720 = 12:00 PM, 1439 = 11:59 PM)
//   "absolute minute" = dayNum(date) * 1440 + minute of day
//       -> one number for a moment in time, so comparing/subtracting times is just math.
//
// $('id') -> document.getElementById('id')
export const $ = (id) => document.getElementById(id);

// store.get/set -> localStorage, but never crashes (e.g. private browsing where storage is blocked).
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};

// norm('Pahina Central') -> 'pahinacentral'. Used as the barangay 'key' everywhere.
export const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// esc(text) -> HTML-safe text. ALWAYS use this before putting feed/user text inside innerHTML.
export const esc  = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// toMin('13:30') -> 810 (minutes since midnight)
export const toMin = (t) => { const [h, m] = t.split(':'); return +h * 60 + +m; };

// fmtMin(810) -> '1:30 PM'. Wraps around, so 1440+ or negative values still work.
export const fmtMin = (m) => {
  m = ((m % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

// fmt('13:30') -> '1:30 PM'
export const fmt = (t) => fmtMin(toMin(t));

// fmtRange(event) -> '10:00 PM – 2:00 AM (next day)'
export const fmtRange = (e) => `${fmt(e.start)} – ${fmt(e.end)}${toMin(e.end) <= toMin(e.start) ? ' (next day)' : ''}`;

// fmtDate('2026-12-03') -> 'Dec 3'
export const fmtDate = (d) => new Date(d + 'T00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// fmtClock(unixSeconds) -> '2:05 PM' in Manila time
export const fmtClock = (sec) => new Date(sec * 1000).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });

// clock.skew = (server time - this phone's time) in ms. loadCrowd() sets it from the server's clock,
// so "now" is right even when the phone's own clock is wrong. 0 until the first server reply.
export const clock = { skew: 0 };
// nowDate() -> the current moment as a Date, corrected by clock.skew.
export const nowDate = () => new Date(Date.now() + clock.skew);

// todayStr() -> today's date in Manila as 'YYYY-MM-DD' ('en-CA' locale gives that format).
export const todayStr = () => nowDate().toLocaleDateString('en-CA', { timeZone: TZ });

// dayNum('2026-12-03') -> number of days since 1 Jan 1970. Used to build 'absolute minutes'.
export const dayNum = (d) => Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5);

// nowMin() -> the current minute of the day in Manila (0..1439), whatever the phone's own timezone is.
export const nowMin = () => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).formatToParts(nowDate());
  const get = (type) => +parts.find((p) => p.type === type).value;
  return (get('hour') % 24) * 60 + get('minute');
};

// nowAbs() -> the current 'absolute minute' (right now, in Manila).
export const nowAbs = () => dayNum(todayStr()) * 1440 + nowMin();

// sliderMin() -> the minute of day picked on the time slider.
export const sliderMin = () => +$('slider').value;

// postJson(url, data) -> sends data as JSON. Always resolves to { ok: true/false, data: <server reply> }.
// (Only rejects if there's no connection at all.)
export const postJson = (url, body) => fetch(url, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
}).then((r) => r.json().catch(() => ({})).then((data) => ({ ok: r.ok, data })));
