import { renderBanner } from './banner.js';
import { COLOR, RANK } from './config.js';
import { bestClass, classify, crowdFlag, touchesDay } from './events.js';
import { renderCrowd } from './crowd.js';
import { renderPanel } from './panel.js';
import { S, paths, view } from './state.js';
import { $, dayNum, esc, fmtClock, fmtDate, fmtMin, sliderMin } from './utils.js';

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

  let affected = 0, crowded = 0;
  Object.keys(paths).forEach((k) => {
    const best = bestClass(view.status[k] || []);
    if (best === 'on' || best === 'next') affected++;
    const yellow = best !== 'on' && crowdFlag(k);
    if (yellow) crowded++;
    paths[k].setAttribute('class', `${paths[k].dataset.c} ${best}${yellow ? ' crowd' : ''}${k === S.sel ? ' sel' : ''}`);
  });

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

function renderOrphans(orphans) {
  const names = Object.keys(orphans), box = $('orphans');
  box.style.display = names.length ? 'block' : 'none';
  box.innerHTML = '<div class="muted">Listed, but not placed on the map:</div>'
    + names.map((a) => `<span class="chip" style="background:${COLOR[orphans[a]]}">${esc(a)}</span>`).join('');
}
