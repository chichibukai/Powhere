import { ALERT_WITHIN_MIN, PREPARE_MSG } from './config.js';
import { isActive } from './events.js';
import { S, paths } from './state.js';
import { $, dayNum, fmt, fmtDate, fmtRange, nowAbs, sliderMin } from './utils.js';

const BASE_TITLE = document.title;

const untilText = (d) => `${d >= 60 ? Math.floor(d / 60) + 'h ' : ''}${d % 60}m`;

export function renderBanner() {
  const banner = $('banner');
  if (!S.mine || !paths[S.mine]) {
    banner.className = 'hero hidden';
    document.title = BASE_TITLE;
    return;
  }

  const T = S.day ? dayNum(S.day) * 1440 + sliderMin() : nowAbs();
  let cur = null, next = null;
  S.events.forEach((e) => {
    if (!e._k.includes(S.mine)) return;
    if (isActive(e, T)) cur = cur || e;
    else if (e._s > T && (!next || e._s < next._s)) next = e;
  });

  const name = paths[S.mine].dataset.n;
  const soon = !!next && next._s - T <= ALERT_WITHIN_MIN;
  banner.className = 'hero' + (cur ? ' live' : soon ? ' soon' : '');
  let title = BASE_TITLE;

  if (cur) {
    banner.textContent = `⚠ Brownout now: ${name}, until ${cur.type === 'emergency' ? 'about ' : ''}${fmt(cur.end)}${cur.type === 'emergency' ? ' (estimated)' : ` (${cur._f - T} min left)`}`;
    title = `⚠ Brownout now · ${name}`;
  } else if (next) {
    const d = next._s - T;
    banner.textContent = `${soon ? '⚠ ' : ''}Upcoming: Brownout in ${name} in ${untilText(d)} (${fmtDate(next.date)}, ${fmtRange(next)})`;
    const note = document.createElement('div');
    note.className = 'muted'; note.textContent = PREPARE_MSG;
    banner.appendChild(note);
    if (soon) title = `⚠ Brownout in ${untilText(d)} · ${name}`;
  } else {
    banner.textContent = `${name}: no confirmed brownout listed`;
  }
  document.title = title;
}
