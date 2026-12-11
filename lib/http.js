// lib/http.js — tiny helpers shared by the api/ files so each endpoint stays short.
//
// jsonOut(res, status, body) -> send a JSON answer with the given HTTP status code.
// 'no-store' tells browsers/CDNs not to cache it. Optional extra headers can be passed in.
export const jsonOut = (res, status, body, headers = {}) => {
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.status(status).json(body);
};

// Vercel parses JSON bodies into req.body; accept only plain objects.
// postedJson(req, res) -> the request's JSON body as an object, or null.
// If it returns null, it ALREADY sent an error to the browser (405 if not POST, 400 if bad JSON),
// so the caller should just `return`.
export function postedJson(req, res) {
  if (req.method !== 'POST') { jsonOut(res, 405, { error: 'POST only' }); return null; }
  let data = req.body;
  if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = null; } }
  if (!data || typeof data !== 'object' || Array.isArray(data)) { jsonOut(res, 400, { error: 'Invalid request' }); return null; }
  return data;
}

// sendPage(res, r) -> sends a page built by lib/pages.js.
// r looks like: { status: 200, type: 'text/html; charset=utf-8', headers: {...}, body: '<html>...' }
export function sendPage(res, r) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', r.type);
  for (const [k, v] of Object.entries(r.headers || {})) res.setHeader(k, v);
  res.status(r.status).send(r.body);
}
