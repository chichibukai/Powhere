// GET /check  (vercel.json rewrites /check -> /api/check)
// Temporary admin page that compares the feed against one VECO advisory.
// All the real work is in lib/pages.js -> checkPage().
import { checkPage } from '../lib/pages.js';
import { sendPage } from '../lib/http.js';

export default async function handler(req, res) {
  sendPage(res, await checkPage());
}
