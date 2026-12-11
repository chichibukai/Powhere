// app.js — the STARTING POINT of the browser code (loaded by index.html).
// It wires up buttons/inputs, then loads data and refreshes it every minute.
//
// Quick map of the other files:
//   state.js    shared app state (S), the map's barangay shapes (paths), what's drawn (view)
//   config.js   settings: colors, labels, name aliases, time limits
//   utils.js    small helpers: $, time formatting, localStorage, POST
//   data.js     downloads /api/outages and re-renders everything
//   events.js   time math for each outage event (is it on / upcoming / done?)
//   draw.js     colors the map + updates the header line for the chosen day & time
//   map.js      map clicks, hover tooltip, zoom
//   panel.js    side panel for the selected barangay
//   banner.js   big top banner + 'brownout started' notification for "my barangay"
//   today.js    "Today" card and "Next brownouts" list
//   tabs.js     the row of date buttons
//   crowd.js    crowdsourced "No power / Power is on" reports
//   feedback.js "Rate this app" popup
import { renderBanner } from './banner.js';
import { initCrowd, loadCrowd } from './crowd.js';
import { load } from './data.js';
import { draw } from './draw.js';
import { initFeedback } from './feedback.js';
import { initMap, setZoom } from './map.js';
import { S, paths } from './state.js';
import { goDay } from './tabs.js';
import { $, norm, nowMin, todayStr } from './utils.js';

// Find every barangay shape on the map and make it clickable (fills in `paths`).
initMap();

// Search box: when the person picks/types a barangay, select it on the map.
// Tries an exact key match first, otherwise the first barangay whose key CONTAINS the text.
$('search').onchange = function () {
  const v = norm(this.value);
  const k = paths[v] ? v : Object.keys(paths).find((x) => x.includes(v));
  if (v && k) { S.sel = k; draw(); paths[k].scrollIntoView?.({ block: 'center', inline: 'center' }); }
};
// Clicking a date in the 'Next brownouts' list jumps the map to that day.
$('future').onclick  = (ev) => { const row = ev.target.closest('[data-d]'); if (row) goDay(row.dataset.d); };
$('zoomIn').onclick  = () => setZoom(S.zoom + .5);
$('zoomOut').onclick = () => setZoom(S.zoom - .5);
// Moving the time slider = looking at another time, so turn off 'Live' mode and redraw.
$('slider').oninput  = () => { S.live = false; draw(); };
// 'Live' button: jump back to today and the current time, then reload.
$('liveBtn').onclick = () => { S.day = todayStr(); S.live = true; $('slider').value = nowMin(); lastMin = nowMin(); load(); loadCrowd(); };
// ----- Real-time clock -----
// While 'Live' is on, the slider/clock follows the real Manila time (synced to the server, see
// utils.js clock.skew). Checked every second but only redraws when the minute changes. If midnight
// passes, it jumps to the new day and reloads.
let lastMin = -1;
function tick() {
  const m = nowMin();
  if (m === lastMin) return;
  lastMin = m;
  renderBanner(); // also sends the 'brownout started' notification right on time
  if (!S.live) return;
  if (S.day !== todayStr()) { S.day = todayStr(); load(); return; }
  $('slider').value = m;
  draw();
}
setInterval(tick, 1000);

// When the person comes back to this tab, refresh right away instead of waiting up to a minute.
// If they were away more than 5 minutes, go back to Live (today + current time) so the page
// never shows an old slider time.
let hiddenAt = 0;
function comeBack() {
  if (hiddenAt && Date.now() - hiddenAt > 5 * 60000) { S.live = true; S.day = todayStr(); }
  hiddenAt = 0; lastMin = -1;
  loadCrowd(); load(); tick();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else comeBack(); });
// Phones can restore a page from memory without 'visibilitychange'.
window.addEventListener('pageshow', (ev) => { if (ev.persisted) comeBack(); });

// ----- Start up -----
$('slider').value = nowMin();
initCrowd();
initFeedback();
load();
loadCrowd();
// Refresh schedule and crowd reports every 60 seconds (60000 ms).
setInterval(load, 60000);
setInterval(loadCrowd, 60000);
