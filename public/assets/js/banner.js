import { ALERT_WITHIN_MIN, MSG } from './config.js';
import { isActive } from './events.js';
import { S, paths } from './state.js';
import { $, fmt, fmtDate, fmtRange, nowAbs, store } from './utils.js';

// banner.js — the big banner for the person's own barangay (S.mine), plus the browser tab title
// and the optional "notify me when the brownout starts" notification.
const BASE_TITLE = document.title;

// untilText(95) -> '1h 35m'
const untilText = (d) => `${d >= 60 ? Math.floor(d / 60) + 'h ' : ''}${d % 60}m`;

// renderBanner() -> no 'my barangay' set = hide everything.
// Otherwise find:
//   cur  = a brownout happening right now there
//   next = the soonest upcoming one
// Then show red (now), orange (soon = within ALERT_WITHIN_MIN) or plain banner,
// and also put a warning in the browser tab title.
// Emergency outages have no fixed end time, so they say "about" / "(estimated)".
export function renderBanner() {
  const banner = $('banner');
  if (!S.mine || !paths[S.mine]) {
    banner.className = 'hero hidden';
    $('reminder').innerHTML = '';
    document.title = BASE_TITLE;
    return;
  }

  const T = nowAbs();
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
    banner.textContent = `⚠ ${name}: confirmed brownout NOW until ${cur.type === 'emergency' ? 'about ' : ''}${fmt(cur.end)}${cur.type === 'emergency' ? ' (estimated)' : ` (${cur._f - T} min left)`}`;
    title = `⚠ Brownout now · ${name}`;
    maybeNotify(name, cur, T);
  } else if (next) {
    const d = next._s - T;
    banner.textContent = `${soon ? '⚠ ' : ''}${name}: confirmed brownout in ${untilText(d)} (${fmtDate(next.date)}, ${fmtRange(next)})`;
    if (soon) title = `⚠ Brownout in ${untilText(d)} · ${name}`;
    if (next.type === 'rotational') {
      const note = document.createElement('div');
      note.className = 'muted'; note.textContent = MSG;
      banner.appendChild(note);
    }
  } else {
    banner.textContent = `${name}: no confirmed brownout listed`;
  }
  document.title = title;

  $('reminder').innerHTML = `<button class="btn${S.remind ? ' a' : ''}" id="remindBtn">Notify me when the brownout starts${S.remind ? ' (on)' : ''}</button>
    <span class="muted">works while this page is open</span>`;
  $('remindBtn').onclick = toggleReminder;
}

// Send ONE phone/desktop notification at the moment a brownout starts in the person's barangay.
// Only if: the notification is turned on, permission is granted, and we haven't already notified for
// this event. It only fires if the brownout started within the last NOTIFY_GRACE_MIN minutes, so opening
// the page in the middle of an old brownout doesn't notify. (Only works while the page is open -- there's
// no push server.) app.js checks every minute, right when the minute changes.
const NOTIFY_GRACE_MIN = 10;
function maybeNotify(name, e, T) {
  const id = `${e.id}${e.date}${e.start}`;
  if (!S.remind || T - e._s > NOTIFY_GRACE_MIN || S.notified[id] || !window.Notification || Notification.permission !== 'granted') return;
  S.notified[id] = true;
  store.set('notified', JSON.stringify(Object.keys(S.notified).slice(-50)));
  const until = e.type === 'emergency' ? `about ${fmt(e.end)} (estimated)` : fmt(e.end);
  new Notification(`⚠ Brownout now · ${name}`, { body: `Started ${fmt(e.start)} · until ${until}` });
}

// Turn the reminder on (asks the browser for notification permission first) or off.
function toggleReminder() {
  if (!window.Notification) { alert('Notifications not supported on this browser'); return; }
  const save = (on) => { S.remind = on; store.set('remind', on ? '1' : '0'); renderBanner(); };
  if (S.remind) save(false);
  else Notification.requestPermission().then((p) => save(p === 'granted'));
}
