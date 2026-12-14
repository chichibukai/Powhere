import { draw } from './draw.js';
import { S } from './state.js';
import { $, fmtDate, nowMin, todayStr } from './utils.js';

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

export function goDay(d) {
  S.day = d; S.live = d === todayStr();
  $('slider').value = S.live ? nowMin() : 720;
  renderTabs(S.dates); draw();
}
