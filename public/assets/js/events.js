import { ALIASES, COLOR, CROWD_MIN, LABEL, RANK } from './config.js';
import { S, paths } from './state.js';
import { dayNum, norm, toMin, todayStr } from './utils.js';

// events.js — time logic for outage events.
//
// indexEvents() (bottom of file) adds these helper fields to each event:
//   e._s  start, as an "absolute minute" (see utils.js)
//   e._f  finish, as an absolute minute (handles events that end after midnight)
//   e._k  map keys of the barangays affected, e.g. ['lahug', 'apas']
//   e._o  "orphans": area names from the feed that we couldn't find on the map
//
// In this file T always means "the absolute minute we're looking at".
//
// isActive(e, T) -> true if the brownout is happening at time T.
export const isActive = (e, T) => T >= e._s && T < e._f;

// classify(e, T) -> 'done' (already ended), 'on' (happening now) or 'next' (hasn't started).
export const classify = (e, T) => {
  if (T >= e._f) return 'done';
  return T >= e._s ? 'on' : 'next';
};

// bestClass([{c:'done'},{c:'on'}]) -> 'on'. Picks the most important status using RANK in config.js.
export const bestClass = (list) => list.reduce((b, x) => (RANK[x.c] > RANK[b] ? x.c : b), '');

// crowdFlag(k) -> true if barangay k has enough crowd reports (any status: "No power" OR "Power is on").
// Reports are about RIGHT NOW, so it only applies when the person is looking at today. It ALSO applies
// when the feed has nothing for today (S.hasToday = false) and the map falls back to another date,
// otherwise the yellow would never show on days without a listed brownout.
export const crowdFlag = (k) => {
  const c = S.crowd[k];
  const viewingNow = S.day === todayStr() || !S.hasToday;
  return !!c && viewingNow && c.off + c.on >= CROWD_MIN;
};

// touchesDay(e, '2026-12-03') -> true if ANY part of the event falls on that date.
export const touchesDay = (e, d) => e._s < (dayNum(d) + 1) * 1440 && e._f > dayNum(d) * 1440;

// futureOf(filterFn) -> events on dates after today that pass filterFn, earliest first.
export const futureOf = (pred) => S.events
  .filter((e) => e.date > todayStr() && pred(e))
  .sort((a, b) => a._s - b._s);

// tagHtml(e, T) -> the little colored status label HTML, e.g. 'Brownout now'.
export const tagHtml = (e, T) => {
  const c = classify(e, T);
  return `<span class="tag" style="background:${COLOR[c]}">${LABEL[c]}</span>`;
};

// mapKey('To-ong', 'Cebu City') -> 'toongpardo', or null if the area isn't on our map.
// Special case: plain 'Basak' under Cebu City means Basak Pardo.
function mapKey(area, groupLabel) {
  let k = norm(area);
  if (k === 'basak' && groupLabel === 'Cebu City') k = 'basakpardo';
  k = ALIASES[k] || k;
  return paths[k] ? k : null;
}

// Run once after every data load. Fills e._s, e._f, e._k, e._o (explained at top of file).
// If the end time is earlier than the start time (e.g. 22:00 - 02:00), it ends the next day,
// so 1440 minutes (one day) are added to the end.
export function indexEvents() {
  S.events.forEach((e) => {
    const s = toMin(e.start), f = toMin(e.end);
    e._s = dayNum(e.date) * 1440 + s;
    e._f = e._s + (f <= s ? f + 1440 : f) - s;
    e._k = []; e._o = [];
    (e.groups || []).forEach((g) => (g.areas || []).forEach((a) => {
      const k = mapKey(a, g.label);
      const list = k ? e._k : e._o, v = k || a;
      if (!list.includes(v)) list.push(v);
    }));
  });
}
