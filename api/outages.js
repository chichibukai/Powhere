// GET /api/outages
// The main data endpoint. The browser (public/assets/js/data.js) calls this every 60 seconds.
//
// Flow: fetch VECO feed (cached) -> keep only confirmed Cebu City events -> send JSON:
//   { updated: <unix seconds when fetched>, stale: <true if using old cached copy>, events: [...] }
import { fetchOutages, normalizeOutages } from '../lib/outages.js';

export default async function handler(req, res) {
  const result = await fetchOutages();
  // No fresh data AND no cached copy -> tell the browser the source is down (502).
  if (!result) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: 'Upstream API unavailable' });
  }
  // Let Vercel's CDN reuse this answer for 60s (and serve a slightly old one for up to 5 min
  // while it refreshes). This keeps us from hitting the source feed on every single visit.
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  res.status(200).json({ updated: result.updated, stale: result.stale, events: normalizeOutages(result.events) });
}
