import { renderBanner } from './banner.js';
import { COLOR, RANK } from './config.js';
import { bestClass, classify, crowdFlag, touchesDay } from './events.js';
import { renderCrowd } from './crowd.js';
import { renderPanel } from './panel.js';
import { S, paths, view } from './state.js';
import { $, dayNum, esc, fmtClock, fmtDate, fmtMin, sliderMin } from './utils.js';

// draw.js — redraws the map for the chosen day + slider time. Called A LOT (every slider move),
// so it only does quick work.
//
//   t = slider time (minute of day, 0..1439)
//   T = same moment as an absolute minute (see utils.js)
//
// Steps:
//   1. For each event on this day, work out its status at time T (on/next/done)
//   2. Store that per barangay in view.status, and track 'orphans' (areas not on the map)
//   3. Color each barangay shape by its most important status (CSS classes on, next, done)
//   4. Update the header line, the orphan list, the side panel and the crowd box
export function draw() {
  const t = sliderMin();
  const T = dayNum(S.day) * 1440 + t;
  view.status = {};
  const orphans = {};

  $('clock').textContent = fmtMin(t);
  $('liveBtn').classList.toggle('a', S.live);

  S.events.filter((e) => touchesDay(e, S.day)).forEach((e) => {
    const c = classify(e, T);
    e._k.forEach((k) => (view.status[k] = view.status[k] || []).push({ e, c }));
    e._o.forEach((a) => { if (!orphans[a] || RANK[c] > RANK[orphans[a]]) orphans[a] = c; });
  });

  // Paint every barangay. The 'class' = its original color class + status + ' sel' if selected.
  // Color priority:
  //   red    = confirmed brownout happening at the shown time ('on')  -> always wins
  //   yellow = neighbors reported it (crowdsourced, unverified)       -> beats 'next' (upcoming, not started yet)
  //   red    = confirmed brownout coming up ('next')
  //   green  = nothing
  let affected = 0, crowded = 0;
  Object.keys(paths).forEach((k) => {
    const best = bestClass(view.status[k] || []);
    if (best === 'on' || best === 'next') affected++;
    const yellow = best !== 'on' && crowdFlag(k);
    if (yellow) crowded++;
    paths[k].setAttribute('class', `${paths[k].dataset.c} ${best}${yellow ? ' crowd' : ''}${k === S.sel ? ' sel' : ''}`);
  });

  // Header line under the title, e.g. '12 barangays with a confirmed brownout · Dec 3, 2:00 PM'.
  $('sub').textContent = `${affected} barangays with a confirmed brownout`
    + (crowded ? ` · ${crowded} reported by neighbors` : '')
    + ` · ${fmtDate(S.day)}, ${fmtMin(t)}`
    + (S.updated ? ` · data fetched ${fmtClock(S.updated)}` : '')
    + (S.hasToday ? '' : ' · nothing listed for today, showing latest date');

  renderOrphans(orphans);
  renderPanel();
  renderBanner();
  renderCrowd();
}

// Shows area names from the feed that couldn't be matched to a map shape (fix with ALIASES in config.js).
function renderOrphans(orphans) {
  const names = Object.keys(orphans), box = $('orphans');
  box.style.display = names.length ? 'block' : 'none';
  box.innerHTML = '<div class="muted">Listed, but not placed on the map:</div>'
    + names.map((a) => `<span class="chip" style="background:${COLOR[orphans[a]]}">${esc(a)}</span>`).join('');
}
