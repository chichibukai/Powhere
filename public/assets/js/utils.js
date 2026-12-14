import { TZ } from './config.js';

export const $ = (id) => document.getElementById(id);

export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};

export const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export const esc  = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const toMin = (t) => { const [h, m] = t.split(':'); return +h * 60 + +m; };

export const fmtMin = (m) => {
  m = ((m % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

export const fmt = (t) => fmtMin(toMin(t));

export const fmtRange = (e) => `${fmt(e.start)} – ${fmt(e.end)}${toMin(e.end) <= toMin(e.start) ? ' (next day)' : ''}`;

export const fmtDate = (d) => new Date(d + 'T00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export const fmtClock = (sec) => new Date(sec * 1000).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });

export const clock = { skew: 0 };
export const nowDate = () => new Date(Date.now() + clock.skew);

export const todayStr = () => nowDate().toLocaleDateString('en-CA', { timeZone: TZ });

export const dayNum = (d) => Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5);

export const nowMin = () => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).formatToParts(nowDate());
  const get = (type) => +parts.find((p) => p.type === type).value;
  return (get('hour') % 24) * 60 + get('minute');
};

export const nowAbs = () => dayNum(todayStr()) * 1440 + nowMin();

export const sliderMin = () => +$('slider').value;

export const postJson = (url, body) => fetch(url, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
}).then((r) => r.json().catch(() => ({})).then((data) => ({ ok: r.ok, data })));
