import { renderBanner } from './banner.js';
import { COLOR, MSG } from './config.js';
import { draw } from './draw.js';
import { futureOf, statusLabel, tagHtml, touchesDay } from './events.js';
import { S, paths, view } from './state.js';
import { renderFuture, renderToday } from './today.js';
import { $, esc, fmtDate, fmtRange, store } from './utils.js';

export function renderPanel() {
  const panel = $('panel');
  panel.className = 'card' + (S.sel ? ' sheet' : '');
  document.body.classList.toggle('sheet-open', !!S.sel && innerWidth < 900);
  if (!S.sel) { panel.textContent = 'Tap a barangay to see its schedule.'; return; }

  const name = paths[S.sel].dataset.n;
  const items = (view.status[S.sel] || []).slice().sort((a, b) => a.e._s - b.e._s);
  const isMine = S.mine === S.sel;
  const later = futureOf((e) => e._k.includes(S.sel) && !touchesDay(e, S.day));
  const laterHtml = later.length
    ? '<div class="muted" style="margin-top:14px"><b>Coming days</b></div>' + later.map((e) => `
    <div class="item">
      <div><b>${fmtDate(e.date)} · ${fmtRange(e)}</b>
        <div class="muted">${esc(e.type)} · ${esc(e.title)}</div></div>
      ${tagHtml(e, -1)}
    </div>`).join('')
    : '';

  const rows = items.map(({ e, c }) => `
    <div class="item">
      <div>
        <b>${fmtRange(e)}</b>
        <div class="muted">${esc(e.type)} · ${esc(e.title)}</div>
        ${c === 'next' && e.type === 'rotational' ? `<div class="muted">${MSG}</div>` : ''}
      </div>
      <span class="badge" style="background:${COLOR[c]}">${statusLabel(c)}</span>
    </div>`).join('');

  panel.innerHTML = `
    <div class="panel-head">
      <b style="font-size:1.05rem">${esc(name)}</b>
      <div>
        <button class="btn${isMine ? ' a' : ''}" id="setMine">${isMine ? 'My barangay' : 'Set as mine'}</button>
        <button class="btn" id="closePanel" style="min-width:42px" aria-label="Close">✕</button>
      </div>
    </div>
    ${innerWidth < 900 ? '<button class="btn" id="reportBtn" style="margin-top:10px;width:100%">📣 Report power status here</button>' : ''}
    ${rows || '<div class="muted" style="margin-top:8px">No outage listed for this barangay on this date.</div>'}${laterHtml}`;

  $('setMine').onclick = () => { S.mine = S.sel; store.set('mine', S.mine); draw(); renderBanner(); renderToday(); renderFuture(); };
  $('closePanel').onclick = () => { S.sel = null; draw(); };
  if ($('reportBtn')) $('reportBtn').onclick = () => $('crowd').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
