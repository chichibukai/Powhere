import { store } from './utils.js';

// state.js — data shared by all the browser files. Any file can read or change these.
//
// S (short for "State"):
//   events      outage list from /api/outages (events.js adds _s, _f, _k, _o to each — see there)
//   dates       all dates that have events, sorted ('YYYY-MM-DD')
//   day         the date currently shown on the map
//   sel         map key of the barangay the person tapped (e.g. 'lahug'), or null
//   live        true = slider follows the real clock; false = person is looking at another time
//   zoom        map zoom level, 1 to 4
//   hasToday    false if the feed has nothing for today (we show the latest date instead)
//   updated     when the server fetched the feed (Unix seconds)
//   stale       true if the server could only give an old cached copy
//   crowd...    crowdsourced reports (see crowd.js)
//   mine        the person's saved "my barangay" key (kept in localStorage)
//   remind      true if the "notify me when the brownout starts" button is on (kept in localStorage)
//   notified    which events already sent a notification, so we don't repeat it (kept in localStorage)
export const S = {
  events: [], dates: [], day: null, sel: null, live: true, zoom: 1, hasToday: true,
  updated: 0, stale: false,
  crowd: {}, crowdList: [], crowdNow: 0, crowdAt: 0, crowdWindow: 480, crowdErr: false,
  mine: store.get('mine'), remind: store.get('remind') === '1', notified: (() => { try { return Object.fromEntries(JSON.parse(store.get('notified') || '[]').map((k) => [k, true])); } catch { return {}; } })(),
};

// paths: barangay map key -> its <path> shape in the SVG map. Filled by map.js initMap().
// e.g. paths.lahug.dataset.n === 'Lahug' (the display name)
export const paths = {};

// view.status: for the day/time being drawn, barangay key -> list of { e: event, c: status }.
// Rebuilt by draw.js every time the map is redrawn; read by the tooltip and side panel.
export const view = { status: {} };
