// config.js — settings you might want to change. No logic here.
export const TZ  = 'Asia/Manila';

// Extra tip shown for rotational brownouts.
export const MSG = 'Please charge your things first before the rotational brownout will occur.';

// Shown in the banner when a brownout is coming up for the person's barangay.
export const PREPARE_MSG = 'Please prepare what you need: charge your phone, power bank, lights and other devices, and store water if needed.';

// The feed and the map sometimes spell barangays differently.
// Left side = feed name (normalized), right side = the map's key. e.g. 'toong' in the feed is 'toongpardo' on the map.
// Add a line here if a barangay shows up under "Listed, but not placed on the map".
export const ALIASES = {
  sambag1: 'sambagi', sambag2: 'sambagii', toong: 'toongpardo', kinasangan: 'kinasanganpardo',
  quiot: 'quiotpardo', buot: 'buottauppardo', hipodromo: 'hippodromo', suba: 'subapob',
  poblacionpardo: 'pardo', sannicolasproper: 'sannicolascentral', sannicolassannicolasproper: 'sannicolascentral',
  duljofatima: 'duljo', duljoduljofatima: 'duljo',
};

// Which status matters most when a barangay has several events: on (now) > next (upcoming) > done/none.
export const RANK  = { on: 2, next: 1, done: 0, '': 0 };

// Text shown for each status. The '' (empty) status means no confirmed outage.
export const LABEL = { on: 'Brownout now', next: 'Upcoming', done: 'Ended', '': 'No confirmed outage' };

// Map/badge color for each status (the --now, --mut, --pw colors are defined in style.css).
export const COLOR = { on: 'var(--now)', next: 'var(--now)', done: 'var(--mut)', '': 'var(--pw)' };

// STALE_AFTER_MIN: show the "may be outdated" warning if the data is older than this many minutes.
// ALERT_WITHIN_MIN: the banner turns orange ("soon") when the next brownout is this close.
export const STALE_AFTER_MIN = 15;
export const ALERT_WITHIN_MIN = 30;

// Crowd reports needed before a barangay goes yellow (unverified, red still wins).
export const CROWD_MIN = 1;

// How long a barangay STAYS yellow after its latest crowd report, then it goes back to green.
// Scheduled maintenance usually lasts 3-8 hours, so:
//   latest report is "No power"    -> yellow for CROWD_OFF_HOURS (up to 8h)
//   latest report is "Power is on" -> yellow for CROWD_ON_HOURS  (3h, power is already back)
// Each new report restarts the timer. Keep both <= the server window (WINDOW_SEC in api/crowd.js).
export const CROWD_OFF_HOURS = 8;
export const CROWD_ON_HOURS = 3;

// Evaluation round tag saved with every feedback response. Change to 'eval-2' for the next round.
export const EVAL_ROUND = 'eval-1';
export const EVAL_LABEL = 'First evaluation';
