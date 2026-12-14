import { fetchOutages, normalizeOutages } from '../lib/outages.js';

export default async function handler(req, res) {
  const result = await fetchOutages();
  if (!result) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: 'Upstream API unavailable' });
  }
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  res.status(200).json({ updated: result.updated, stale: result.stale, events: normalizeOutages(result.events) });
}
