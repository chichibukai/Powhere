# Cebu City Brownout Tracker — how the code works

A map of Cebu City's 80 barangays that shows **confirmed** VECO brownout schedules,
plus a crowdsourced "No power / Power is on" box and a simple star rating for the prototype.
It runs on **Vercel** (Node 20) and stores reports in **Upstash Redis**.

## The big picture

```
 VECO outage feed (JSON)
          │  fetched at most once a minute, cached
          ▼
 lib/outages.js ── keeps only confirmed Cebu City events
          │
          ▼
 api/outages.js  ──►  GET /api/outages  ──►  browser (public/assets/js/*)
                                               │  colors the map, shows Today,
                                               │  banner, panel, reminders
 api/crowd.js    ◄──  GET/POST /api/crowd ◄────┤  crowd reports
 api/feedback.js ◄──  POST /api/feedback  ◄────┘  star ratings
          │
          ▼
 lib/store.js  ── Upstash Redis (on Vercel) or local files (in dev)
```

## Folder guide

| Path | What it is | Runs where |
|---|---|---|
| `build.js` | Builds `public/index.html` from `views/index.html` + `cebu-map.svg` | Once, at deploy |
| `views/index.html` | Page template with `{{PLACEHOLDERS}}` | — |
| `cebu-map.svg` | The map. Each barangay is a `<path data-n="Name">` | — |
| `api/` | One file = one URL (Vercel serverless functions) | Server |
| `lib/` | Shared server code used by `api/` | Server |
| `public/assets/js/` | All browser code; starts at `app.js` | Browser |
| `public/assets/style.css` | All styles (colors are CSS variables at the top) | Browser |
| `vercel.json` | Build command, Singapore region, `/results` & `/check` shortcuts, caching | Vercel |

### Server endpoints

| URL | File | Purpose |
|---|---|---|
| `GET /api/outages` | `api/outages.js` | Cleaned schedule for the map |
| `GET/POST /api/crowd` | `api/crowd.js` | Read / add crowd reports (last 8 h shown, kept 7 days) |
| `POST /api/feedback` | `api/feedback.js` | Save a 1–5 star rating (max 5 per device per hour) |
| `/results?key=…` | `api/results.js` → `lib/pages.js` | Admin: ratings summary, `&format=csv` to download |
| `/check` | `api/check.js` → `lib/pages.js` | Temporary admin: compares the feed to one VECO advisory |

### Browser files (in the order things happen)

1. `app.js` — start-up: sets up buttons, then calls `load()` and `loadCrowd()` every minute
2. `map.js` — makes each barangay shape clickable, tooltip, zoom
3. `data.js` — downloads `/api/outages`, then re-renders everything
4. `events.js` — adds time fields to each event and decides on / upcoming / done
5. `draw.js` — colors the map for the chosen day + slider time
6. `panel.js`, `banner.js`, `today.js`, `tabs.js`, `crowd.js`, `feedback.js` — each draws one part of the page
7. `state.js`, `config.js`, `utils.js` — shared state, settings and helpers

## Glossary of short names

The code uses a lot of short names. Here's what they mean:

| Name | Meaning |
|---|---|
| `S` | Shared app **S**tate (`state.js`) |
| `$('id')` | `document.getElementById('id')` |
| `paths` | barangay key → its shape on the map, e.g. `paths.lahug` |
| key | a barangay name made lowercase with only letters/numbers: `"Pahina Central"` → `pahinacentral` (`norm()`) |
| `S.sel` | the barangay the person tapped |
| `S.mine` | the person's saved "my barangay" |
| `t` | minute of the day, 0–1439 (the slider) |
| `T` | "absolute minute" = days since 1970 × 1440 + minute of day. One number per moment, so time math is simple subtraction |
| `e` | one outage event |
| `e._s` / `e._f` | event **s**tart / **f**inish as absolute minutes |
| `e._k` | map **k**eys of the affected barangays |
| `e._o` | **o**rphans: area names that couldn't be matched to the map |
| `c` / status | `'on'` (now), `'next'` (upcoming), `'done'` (ended), `''` (nothing) |
| `ts` | timestamp in Unix **seconds** (server rows) |
| `cid` | anonymous device id = hashed IP, only used for spam limits |

## Common changes

- **A barangay appears under "Listed, but not placed on the map"** → add a line to `ALIASES` in `public/assets/js/config.js` (feed spelling → map key).
- **New evaluation round** → change `EVAL_ROUND` / `EVAL_LABEL` in `config.js`.
- **Change colors** → CSS variables at the top of `style.css` (`--now`, `--pw`, …).
- **Reports needed before a barangay turns yellow** → `CROWD_MIN` in `config.js`.
- **How long yellow lasts** → `CROWD_OFF_HOURS` (8) / `CROWD_ON_HOURS` (3) in `config.js`. After that the barangay goes back to green.
- **How yellow works** → any crowd report ("No power" or "Power is on") turns the barangay yellow until 8 h (latest report "No power") or 3 h (latest report "Power is on") have passed since its latest report, on today's view (also when the feed has nothing for today). A confirmed brownout happening right now (red) still wins; an *upcoming* scheduled one (`next`) does not. Logic is in `crowdFlag()` (`events.js`) and `draw.js`.
- **Change how long crowd reports are listed** → `WINDOW_SEC` in `api/crowd.js` (keep it ≥ `CROWD_OFF_HOURS`).

## Environment variables (set in Vercel)

| Variable | Used for |
|---|---|
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_*`) | Redis storage. Added automatically when you connect Upstash Redis |
| `ADMIN_KEY` | Password for `/results` |
| `SALT` | Optional secret for hashing device ids (falls back to `ADMIN_KEY`) |
| `OUTAGES_API` | Optional: a different outage feed URL |

## Run locally

```bash
npm install
npm run build   # creates public/index.html
npm run dev     # vercel dev
```

Without Redis variables, reports are saved to `./data/*.jsonl` instead.
