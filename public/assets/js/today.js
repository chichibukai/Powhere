import { MSG } from './config.js';
import { classify, isActive, tagHtml, touchesDay } from './events.js';
import { S, paths } from './state.js';
import { $, esc, fmt, fmtDate, fmtMin, fmtRange, nowAbs, todayStr } from './utils.js';

// Barangay names for an event (map-placed ones first, then names that aren't on the map).
// today.js — the 'Today' card at the top and the 'Next brownouts' list.
const areaNames = (e) => [...new Set([...e._k.map((k) => paths[k].dataset.n), ...e._o])].sort((a, b) => a.localeCompare(b));

// areasHtml(e) -> '📍 Apas, Lahug' — or a collapsible list if more than 6 areas.
const areasHtml = (e) => {
  const names = areaNames(e);
  if (!names.length) return '';
  const list = names.map(esc).join(', ');
  return names.length <= 6
    ? `<div class="areas">📍 ${list}</div>`
    : `<details class="areas"><summary>📍 ${names.length} areas (tap to see)</summary>${list}</details>`;
};

// renderToday() -> the big 'Today' card. Always about the REAL current time (not the slider).
// If 'my barangay' is set, only its events count; otherwise all of Cebu City.
// The headline is picked in this order:
//   nothing listed today -> "No confirmed brownout today"
//   something active now -> "Brownout NOW" (red)
//   something later      -> "Brownout later today" (orange)
//   all have ended       -> "...have ended"
//   others but not mine  -> "No confirmed brownout for your area today"
export function renderToday() {
  const today = todayStr(), T = nowAbs();
  const hasMine = S.mine && paths[S.mine];
  const all = S.events.filter((e) => touchesDay(e, today));
  const scope = (hasMine ? all.filter((e) => e._k.includes(S.mine)) : all).sort((a, b) => a._s - b._s);
  const who = hasMine ? paths[S.mine].dataset.n : 'Cebu City';
  const active = scope.filter((e) => isActive(e, T));
  const upcoming = scope.filter((e) => e._s > T);

  let cls = '', head, desc;
  if (!all.length) {
    head = 'No confirmed brownout today';
    desc = 'Nothing is listed for Cebu City today. Check the “Next brownouts” list for the next days.';
  } else if (active.length) {
    const until = Math.max(...active.map((e) => e._f));
    cls = 'now'; head = 'Brownout NOW';
    const estimated = active.some((e) => e.type === 'emergency');
    desc = `${who}: until ${estimated ? 'about ' : ''}${fmtMin(until)}${estimated ? ' (estimated, restoration time not announced)' : ` (${until - T} min left)`}.`;
  } else if (upcoming.length) {
    const nx = upcoming[0];
    cls = 'later'; head = 'Brownout later today';
    desc = `${who}: next at ${fmtRange(nx)} (${nx.type}).${nx.type === 'rotational' ? ' ' + MSG : ''}`;
  } else if (scope.length) {
    head = 'Today’s confirmed brownouts have ended';
    desc = `${who}: the scheduled times for today have passed.`;
  } else {
    head = 'No confirmed brownout for your area today';
    desc = `${who} is not on today’s list. Schedules can change, so check again later.`;
  }

  // HTML for one event line in the card.
  const row = (e) => {
    const done = classify(e, T) === 'done';
    return `
    <div class="row${isActive(e, T) ? ' active' : ''}">
      <div>${fmtRange(e)}
        <div class="muted">${esc(e.type)}${done ? ` · ended ${fmt(e.end)}` : ''}</div>
        ${areasHtml(e)}
      </div>
      ${tagHtml(e, T)}
    </div>`;
  };
  // Split into 'Earlier today' and 'Now & later today' (sub-headings only if both exist).
  const ended = scope.filter((e) => classify(e, T) === 'done');
  const rest = scope.filter((e) => classify(e, T) !== 'done');
  const part = (label, list) => (list.length ? (ended.length && rest.length ? `<div class="sub">${label}</div>` : '') + list.map(row).join('') : '');
  const rows = part('Earlier today', ended) + part('Now &amp; later today', rest);

  $('today').className = 'today ' + cls;
  $('today').innerHTML = `
    <div class="scope">Today · ${fmtDate(today)} · ${esc(who)}</div>
    <div class="head">${head}</div>
    <div class="desc">${esc(desc)}</div>
    ${rows ? `<div class="list">${rows}</div>` : ''}
    ${hasMine ? '' : '<div class="muted" style="margin-top:10px">Tap your barangay on the map and press “Set as mine” to see only your area.</div>'}`;
}

// inText(minutes) -> '45m', '3h 10m' or '2d 4h'
const inText = (d) => (d < 60 ? `${d}m` : d < 1440 ? `${Math.floor(d / 60)}h ${d % 60}m` : `${Math.floor(d / 1440)}d ${Math.floor((d % 1440) / 60)}h`);

// renderFuture() -> 'Next brownouts' card: every upcoming event (for 'my barangay' if set),
// grouped by date, max 14 dates. Each date block has data-d so app.js can make it clickable.
export function renderFuture() {
  const hasMine = S.mine && paths[S.mine];
  const who = hasMine ? paths[S.mine].dataset.n : 'Cebu City';
  const T = nowAbs();
  const list = S.events
    .filter((e) => e._s > T && (!hasMine || e._k.includes(S.mine)))
    .sort((a, b) => a._s - b._s);
  const box = $('future');

  if (!list.length) {
    box.innerHTML = `<b>Next brownouts · ${esc(who)}</b><div class="muted" style="margin-top:6px">No upcoming confirmed brownouts listed yet.</div>`;
    return;
  }
  const byDate = {};
  list.forEach((e) => (byDate[e.date] = byDate[e.date] || []).push(e));

  box.innerHTML = `<b>Next brownouts · ${esc(who)}</b>
    <div class="muted">${list.length} upcoming confirmed brownout${list.length > 1 ? 's' : ''} · tap a date to see it on the map</div>`
    + Object.keys(byDate).slice(0, 14).map((d) => `
    <div data-d="${d}">
      <div class="fdh">${d === todayStr() ? 'Later today' : new Date(d + 'T00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</div>
      ${byDate[d].map((e) => `
      <div class="row">
        <div>${fmtRange(e)}<div class="muted">${esc(e.type)} · in ${inText(e._s - T)}${hasMine ? '' : ` · ${e._k.length + e._o.length} areas`}</div></div>
        ${tagHtml(e, T)}
      </div>`).join('')}
    </div>`).join('');
}
