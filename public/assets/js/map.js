import { COLOR, LABEL, RANK } from './config.js';
import { draw } from './draw.js';
import { crowdFlag } from './events.js';
import { S, paths, view } from './state.js';
import { $, esc, fmtRange, norm } from './utils.js';

// map.js — the clickable SVG map: setup, tooltip and zoom.
const svgEl = document.querySelector('.map svg');

// setZoom(z) -> zoom 1x to 4x by making the SVG wider than its box (the box scrolls).
export function setZoom(z) {
  S.zoom = Math.max(1, Math.min(4, z));
  if (svgEl) { svgEl.style.width = S.zoom * 100 + '%'; svgEl.style.maxWidth = 'none'; }
}

// showTip(mouseEvent, key) -> small popup near the pointer with the barangay name and its
// most important status right now. Hides itself after 2.5 seconds.
function showTip(ev, k) {
  const top = (view.status[k] || []).slice().sort((a, b) => RANK[b.c] - RANK[a.c])[0];
  const tip = $('tip');
  const dot = (c) => `<i style="background:${c}"></i>`;
  tip.innerHTML = `<b>${esc(paths[k].dataset.n)}</b>` + (top
    ? `${dot(COLOR[top.c])}${LABEL[top.c]} · ${fmtRange(top.e)}`
    : crowdFlag(k) ? `${dot('var(--crowd)')}Reported by neighbors · unverified`
    : `${dot(COLOR[''])}${LABEL['']}`);
  tip.style.left = Math.max(90, Math.min(innerWidth - 90, ev.clientX)) + 'px';
  tip.style.top = Math.max(60, ev.clientY) + 'px';
  tip.className = 'show';
  clearTimeout(showTip.timer);
  showTip.timer = setTimeout(hideTip, 2500);
}

function hideTip() { $('tip').className = ''; }

// initMap() -> runs once at start-up. For every <path data-n="Name"> in the map:
//   - remember it in paths[key]
//   - remember its original color class in data-c (draw.js adds status classes on top)
//   - click = select it; hover = tooltip (not on touch screens, where click handles it)
// Also fills the search box's suggestion list with every barangay name.
export function initMap() {
  document.querySelectorAll('.map svg path').forEach((p) => {
    if (!p.dataset.n) return;
    const k = norm(p.dataset.n);
    p.dataset.c = p.getAttribute('class') || '';
    paths[k] = p;
    p.onclick = (e) => { S.sel = k; draw(); showTip(e, k); };
    p.onmouseenter = p.onmousemove = (e) => { if (e.pointerType !== 'touch') showTip(e, k); };
    p.onmouseleave = hideTip;
  });
  $('barangays').innerHTML = Object.values(paths).map((p) => `<option value="${esc(p.dataset.n)}">`).join('');
  document.addEventListener('click', (e) => { if (!e.target.closest('path')) hideTip(); });
}
