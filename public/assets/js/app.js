import { renderBanner } from './banner.js';
import { initCrowd, loadCrowd } from './crowd.js';
import { load } from './data.js';
import { draw } from './draw.js';
import { initFeedback } from './feedback.js';
import { initMap, setZoom } from './map.js';
import { S, paths } from './state.js';
import { goDay } from './tabs.js';
import { $, norm, nowMin, todayStr } from './utils.js';

initMap();

$('search').onchange = function () {
  const v = norm(this.value);
  const k = paths[v] ? v : Object.keys(paths).find((x) => x.includes(v));
  if (v && k) { S.sel = k; draw(); paths[k].scrollIntoView?.({ block: 'center', inline: 'center' }); }
};
$('future').onclick  = (ev) => { const row = ev.target.closest('[data-d]'); if (row) goDay(row.dataset.d); };
$('zoomIn').onclick  = () => setZoom(S.zoom + .5);
$('zoomOut').onclick = () => setZoom(S.zoom - .5);
$('slider').oninput  = () => { S.live = false; draw(); };
$('liveBtn').onclick = () => { S.day = todayStr(); S.live = true; $('slider').value = nowMin(); lastMin = nowMin(); load(); loadCrowd(); };
let lastMin = -1;
function tick() {
  const m = nowMin();
  if (m === lastMin) return;
  lastMin = m;
  renderBanner();
  if (!S.live) return;
  if (S.day !== todayStr()) { S.day = todayStr(); load(); return; }
  $('slider').value = m;
  draw();
}
setInterval(tick, 1000);

let hiddenAt = 0;
function comeBack() {
  if (hiddenAt && Date.now() - hiddenAt > 5 * 60000) { S.live = true; S.day = todayStr(); }
  hiddenAt = 0; lastMin = -1;
  loadCrowd(); load(); tick();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else comeBack(); });
window.addEventListener('pageshow', (ev) => { if (ev.persisted) comeBack(); });

$('slider').value = nowMin();
initCrowd();
initFeedback();
load();
loadCrowd();
setInterval(load, 60000);
setInterval(loadCrowd, 60000);
