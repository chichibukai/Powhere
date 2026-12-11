import { draw } from './draw.js';
import { S } from './state.js';
import { $, fmtDate, nowMin, todayStr } from './utils.js';

// tabs.js — the row of date buttons above the map.
// renderTabs(dates) -> one button per date, highlights the shown day and scrolls it into view.
export function renderTabs(dates) {
  const box = $('days'), today = todayStr();
  box.innerHTML = '';
  dates.forEach((d) => {
    const b = document.createElement('button');
    b.textContent = fmtDate(d) + (d === today ? ' (today)' : '');
    b.className = d === S.day ? 'a' : '';
    b.onclick = () => goDay(d);
    box.appendChild(b);
    if (d === S.day && box.scrollTo) setTimeout(() => box.scrollTo({ left: Math.max(0, b.offsetLeft - 12) }), 0);
  });
}

// goDay('2026-12-03') -> show that date. Today = live clock; any other day = slider at 12:00 PM.
export function goDay(d) {
  S.day = d; S.live = d === todayStr();
  $('slider').value = S.live ? nowMin() : 720;
  renderTabs(S.dates); draw();
}
