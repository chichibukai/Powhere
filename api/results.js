// GET /results?key=ADMIN_KEY  (vercel.json rewrites /results -> /api/results)
// Admin page showing the star ratings people gave. Add &format=csv to download them.
// All the real work is in lib/pages.js -> resultsPage().
import { resultsPage } from '../lib/pages.js';
import { sendPage } from '../lib/http.js';

export default async function handler(req, res) {
  // Turn the request path into a URL object so we can read ?key=...&round=...&format=...
  const url = new URL(req.url, 'http://localhost');
  sendPage(res, await resultsPage(url.searchParams));
}
