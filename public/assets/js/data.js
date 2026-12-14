import { renderBanner } from './banner.js';
import { STALE_AFTER_MIN } from './config.js';
import { draw } from './draw.js';
import { indexEvents } from './events.js';
import { S } from './state.js';
import { renderTabs } from './tabs.js';
import { renderFuture, renderToday } from './today.js';
import { $, clock, fmtClock, nowMin, store, todayStr } from './utils.js';

function showWarning(text) {
  const el = $('warn');
  el.textContent = text || '';
  el.classList.toggle('hidden', !text);
}

function checkFreshness() {
  const ageMin = ((Date.now() + clock.skew) / 1000 - S.updated) / 60;
  showWarning(S.stale || ageMin > STALE_AFTER_MIN
    ? `The schedule feed could not be refreshed. Showing data from ${fmtClock(S.updated)}, which may be outdated. Check official VECO announcements.`
    : '');
}

export function load() {
  fetch('api/outages', { cache: 'no-store' })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then((j) => {
      if (!j || !Array.isArray(j.events)) throw new Error('Unexpected data');
      S.events = j.events;
      S.updated = j.updated || 0;
      S.stale = !!j.stale;
      indexEvents();

      const dates = [...new Set(S.events.map((e) => e.date))].sort();
      const today = todayStr();
      S.hasToday = dates.includes(today);
      if (!S.day || !dates.includes(S.day)) S.day = S.hasToday ? today : dates[dates.length - 1];

      if (S.live && S.day === today) $('slider').value = nowMin();
      else if (S.day !== today && S.live) { S.live = false; $('slider').value = 720; }

      S.dates = dates;
      checkFreshness();
      renderTabs(dates); draw(); renderBanner(); renderToday(); renderFuture();
    })
    .catch((err) => {
      if (S.events.length) {
        showWarning(`Could not refresh (${err.message}). Showing data from ${fmtClock(S.updated)}, which may be outdated. Check official VECO announcements.`);
      } else {
        $('sub').textContent = 'Could not load data: ' + err.message;
        $('today').textContent = 'Could not load the schedule. Check your connection and refresh.';
      }
    });
}
