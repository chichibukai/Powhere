import { EVAL_LABEL, EVAL_ROUND } from './config.js';
import { $, esc, postJson, store } from './utils.js';

// feedback.js — the "Rate this app" popup (5 faces = 1 to 5 stars), sent to /api/feedback.
// DONE_KEY: localStorage key remembering that this device already rated in this round.
const DONE_KEY = 'fb_' + EVAL_ROUND;
const FACES = [['😡', 'Bad'], ['😕', 'Poor'], ['😐', 'Okay'], ['😊', 'Good'], ['🤩', 'Great']];

// Build and open the popup (<dialog>). Older browsers without showModal just get the 'open' attribute.
function openFeedback() {
  const dlg = $('fbDialog');
  dlg.innerHTML = `<div class="dlg" style="text-align:center">
    <div class="dlg-head"><b>Rate this app</b>
      <button type="button" class="btn" data-close aria-label="Close" style="min-width:42px">✕</button></div>
    <div class="muted">${esc(EVAL_LABEL)}</div>
    <div class="stars" role="radiogroup" aria-label="Rating">
      ${FACES.map(([emoji, word], i) => `<button type="button" class="star" role="radio" aria-checked="false" aria-label="${word}" data-v="${i + 1}">${emoji}</button>`).join('')}
    </div>
    <div class="muted" id="fbWord">Tap one to send</div>
    <div class="crowd-msg" id="fbMsg" role="status"></div>
  </div>`;
  dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
}

function closeFeedback() {
  const dlg = $('fbDialog');
  dlg.close ? dlg.close() : dlg.removeAttribute('open');
}

// paint(n) -> highlight face number n (0 = none) and show its word.
function paint(n) {
  document.querySelectorAll('#fbDialog .star').forEach((s) => s.classList.toggle('on', +s.dataset.v === n));
  $('fbWord').textContent = n ? FACES[n - 1][1] : 'Tap one to send';
}

let sending = false;
// send(stars) -> post the rating. On error, show a message and let the person try again.
function send(stars) {
  if (sending) return;
  sending = true; paint(stars);
  $('fbMsg').textContent = '';
  postJson('api/feedback', { round: EVAL_ROUND, stars, device: innerWidth < 900 ? 'mobile' : 'desktop' })
    .then(({ ok, data }) => { if (!ok) throw new Error(data.error || 'Could not send. Please try again.'); done(); })
    .catch((err) => {
      sending = false; paint(0);
      const m = $('fbMsg');
      m.className = 'crowd-msg err';
      m.textContent = err instanceof TypeError ? 'No connection. Please try again.' : err.message;
    });
}

// After a successful send: remember it, update the side card, show a thank-you screen.
function done() {
  sending = false;
  store.set(DONE_KEY, '1');
  markDone();
  $('fbDialog').innerHTML = `<div class="dlg" style="text-align:center">
    <div style="font-size:2.2rem">🙏</div>
    <div class="q" style="margin-top:6px">Salamat! Thank you for rating.</div>
    <button type="button" class="btn a" data-close>Close</button></div>`;
}

function markDone() {
  const note = $('fbCardNote');
  if (note && store.get(DONE_KEY)) note.textContent = 'Thanks for rating! You can rate again anytime.';
}

// One-time setup: every [data-fb-open] button opens the popup; clicking a face sends it;
// clicking outside the popup or on ✕ closes it; hovering previews a face.
export function initFeedback() {
  document.querySelectorAll('[data-fb-open]').forEach((b) => { b.onclick = openFeedback; });
  markDone();
  const dlg = $('fbDialog');
  dlg.onclick = (ev) => {
    if (ev.target === dlg || ev.target.closest('[data-close]')) return closeFeedback();
    const star = ev.target.closest('.star');
    if (star) send(+star.dataset.v);
  };
  dlg.onmouseover = (ev) => { const s = ev.target.closest('.star'); if (s && !sending) paint(+s.dataset.v); };
  dlg.onmouseleave = () => { if (!sending && dlg.querySelector('.stars')) paint(0); };
}
