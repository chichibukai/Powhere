import { draw } from './draw.js';
import { classify, serverNow } from './events.js';
import { S, paths } from './state.js';
import { $, clock, esc, fmtRange, postJson } from './utils.js';

// crowd.js — the 'Crowdsource' box: neighbors report "No power" / "Power is on" (unverified).
// Reports go to /api/crowd and everyone sees reports from the last few hours.
//
// STATUS: report type -> [icon, label]
const STATUS = { off: ['🔌', 'No power'], on: ['💡', 'Power is on'] };

// Local variables for this box:
//   draft      text typed in the note field (kept when the box re-renders)
//   msg        the last success/error message shown
//   busy       true while a report is being sent (disables buttons)
//   lastSig    fingerprint of the last render, to skip re-rendering when nothing changed
//   lastTarget which barangay the box was last showing
let draft = '', msg = null, busy = false, lastSig = '', lastTarget;

const nowSec = serverNow; // see events.js

// ago(ts) -> 'just now', '12 min ago' or '1h 5m ago'
const ago = (ts) => {
  const m = Math.max(0, Math.floor((nowSec() - ts) / 60));
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)}h ${m % 60}m ago`;
};

// Where the report was placed + what the official schedule said for that barangay at that moment.
// Note: 480 = 8 hours in minutes, converting UTC to Manila time.
function footer(r) {
  const T = Math.floor(r.ts / 60) + 480; // Manila (UTC+8) minutes
  const day = new Date(r.ts * 1000 + 8 * 3600e3).toISOString().slice(0, 10);
  const hit = S.events.find((e) => (e._k || []).includes(r.key) && classify(e, T) === 'on');
  const soon = !hit && S.events.find((e) => (e._k || []).includes(r.key) && e.date === day && classify(e, T) === 'next');
  const verdict = hit ? `<span class="bad">confirmed brownout at that time (${esc(fmtRange(hit))})</span>`
    : soon ? `<span>no brownout yet · scheduled later (${esc(fmtRange(soon))})</span>`
    : '<span class="ok">no confirmed brownout listed there at that time</span>';
  return `<div class="crowd-foot">📍 Placed in <b>${esc(r.name)}</b> · ${verdict}</div>`;
}

// One-time setup: remember the typed note, and send a report when a status button is clicked.
export function initCrowd() {
  const box = $('crowd');
  box.oninput = (ev) => { if (ev.target.id === 'crowdNote') draft = ev.target.value; };
  box.onclick = (ev) => { const b = ev.target.closest('[data-s]'); if (b) send(b.dataset.s); };
  renderCrowd();
}

// loadCrowd() -> GET /api/crowd, save reports in S, count them per barangay
// (S.crowd.lahug = { off: 3, on: 1, last: <ts>, lastStatus: 'off' }), then redraw.
export function loadCrowd() {
  fetch('api/crowd', { cache: 'no-store' })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then((j) => {
      S.crowdList = (Array.isArray(j.reports) ? j.reports : []).filter((r) => STATUS[r.status]);
      if (j.now) clock.skew = j.now * 1000 - Date.now(); // sync the page clock to the server
      S.crowdNow = j.now || 0; S.crowdAt = Date.now(); S.crowdWindow = j.windowMin || 480;
      S.crowd = {};
      // Reports come newest first, so the first one seen for a barangay is its latest (last / lastStatus).
      S.crowdList.forEach((r) => {
        const c = (S.crowd[r.key] = S.crowd[r.key] || { off: 0, on: 0, last: r.ts, lastStatus: r.status });
        c[r.status]++;
      });
      S.crowdErr = false;
      draw(); // refreshes map outlines + this card
    })
    .catch(() => { S.crowdErr = true; lastSig = ''; renderCrowd(); });
}

// send('off' | 'on') -> post a report for the selected barangay (or 'my barangay' if none is selected).
function send(status) {
  const k = S.sel || S.mine;
  if (!k || !paths[k] || busy) return;
  busy = true; msg = null; lastSig = ''; renderCrowd();
  postJson('api/crowd', { key: k, name: paths[k].dataset.n, status, note: draft })
    .then(({ ok, data }) => {
      msg = ok ? { type: 'ok', text: 'Thanks! Your report was added.' }
               : { type: 'err', text: data.error || 'Could not send. Please try again.' };
      if (ok) { draft = ''; loadCrowd(); }
    })
    .catch(() => { msg = { type: 'err', text: 'No connection. Please try again.' }; })
    .finally(() => { busy = false; lastSig = ''; renderCrowd(); });
}

// renderCrowd() -> builds the box's HTML. The barangay it reports for = selected one, else 'my barangay'.
export function renderCrowd() {
  const box = $('crowd');
  if (!box) return;
  const k = S.sel || S.mine;
  const target = k && paths[k] ? k : null;
  if (target !== lastTarget) { lastTarget = target; msg = null; draft = ''; lastSig = ''; }

  // Only rebuild when something changed (draw() runs constantly while the slider moves),
  // and never while the person is typing a note.
  const sig = [target, S.crowdAt, msg && msg.type, busy, S.crowdErr, Math.floor(Date.now() / 60000)].join('|');
  if (sig === lastSig || document.activeElement === $('crowdNote')) return;
  lastSig = sig;

  const hrs = Math.round(S.crowdWindow / 60);
  const c = target ? (S.crowd[target] || { off: 0, on: 0 }) : null;
  const list = S.crowdList.slice(0, 50); // everyone sees every recent report
  const dis = busy ? ' disabled' : '';

  const rows = list.map((r) => `
    <div class="item${r.key === target ? ' here' : ''}">
      <div><b>${STATUS[r.status][0]} ${STATUS[r.status][1]}</b>
        <div class="muted">${ago(r.ts)}${r.note ? ` · “${esc(r.note)}”` : ''}</div>
        ${footer(r)}</div>
    </div>`).join('');

  box.innerHTML = `
    <div class="crowd-head"><b>Crowdsource</b><span class="badge-soft">Unverified</span></div>
    <div class="muted">Neighbors report what they see right now. This is not official VECO data.</div>
    ${target ? `
      <div class="crowd-who">Report for <b>${esc(paths[target].dataset.n)}</b></div>
      <div class="crowd-btns">
        <button type="button" class="btn off" data-s="off"${dis}>🔌 No power</button>
        <button type="button" class="btn on" data-s="on"${dis}>💡 Power is on</button>
      </div>
      <input id="crowdNote" maxlength="100" placeholder="Short note (optional)" autocomplete="off" value="${esc(draft)}">
      <div class="crowd-count">${c.off} no power · ${c.on} power on · last ${hrs}h</div>`
    : '<div class="crowd-who muted">Tap a barangay on the map (or set yours) to send a report.</div>'}
    ${msg ? `<div class="crowd-msg ${msg.type}" role="status">${esc(msg.text)}</div>` : ''}
    ${S.crowdErr && !list.length ? '<div class="muted" style="margin-top:8px">Could not load reports right now.</div>' : ''}
    <div class="muted" style="margin-top:12px"><b>Latest reports in Cebu City</b></div>
    ${rows ? `<div class="crowd-feed">${rows}</div>` : `<div class="muted" style="margin-top:6px">No reports in the last ${hrs}h.</div>`}`;
}
