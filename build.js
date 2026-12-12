// build.js — runs ONCE when you deploy (Vercel runs `node build.js`, see vercel.json).
// It does not run in the browser and does not run on every visit.
//
// What it does:
//   1. Reads the template views/index.html
//   2. Fills in the {{PLACEHOLDERS}} in that template (CSS link, JS link, the map SVG, etc.)
//   3. Saves the finished page as public/index.html, which Vercel then serves to visitors.
//
// Why the ?v=xxxx on file links? It is a "fingerprint" of the file's contents.
// When a file changes, its fingerprint changes, so browsers download the new version
// instead of using an old cached copy (assets are cached for a year, see vercel.json).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

// Folder paths used below. ROOT = the project folder (where this file lives).
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const ASSETS = path.join(PUBLIC, 'assets');
// The outage data feed. Only used here to print the 'this data feed' link on the page.
const API = process.env.OUTAGES_API || 'https://eulclavie.com/demowebsites/veco-outage/outages.json';

// h() = "HTML-escape". Turns characters like < > & " ' into safe codes so text can be
// dropped into HTML without breaking it (or letting someone inject code).
const h = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
// ver('style.css') -> first 8 characters of a SHA-1 hash of the file's contents (the fingerprint).
const ver = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(ASSETS, f))).digest('hex').slice(0, 8);
// url('style.css') -> '/assets/style.css?v=1a2b3c4d'
const url = (f) => `/assets/${f}?v=${ver(f)}`;

// Build an "import map" for the browser. The JS files import each other with plain names like
// './draw.js'. The import map tells the browser to actually load '/assets/js/draw.js?v=xxxx',
// so every JS file also gets cache-busting without changing any import lines.
const imports = {};
for (const f of fs.readdirSync(path.join(ASSETS, 'js')).filter((n) => n.endsWith('.js')).sort()) {
  imports[`/assets/js/${f}`] = url(`js/${f}`);
}

// Load the Cebu City map. Each barangay is a <path data-n="Barangay Name"> inside this SVG.
// If the file is missing, show a short message instead of crashing the build.
let svg = '';
try { svg = fs.readFileSync(path.join(ROOT, 'cebu-map.svg'), 'utf8'); } catch { /* handled below */ }
// Strip the '<?xml ...?>' header line, since it is not allowed in the middle of an HTML page.
svg = svg.replace(/^\s*<\?xml[^>]*\?>\s*/, '') ||
  '<p style="padding:16px">Map file (cebu-map.svg) not found.</p>';

// The values for each {{PLACEHOLDER}} in views/index.html.
const vars = {
  CSS: h(url('style.css')),
  APP_JS: h(url('js/app.js')),
  API: h(API),
  IMPORTMAP: JSON.stringify({ imports }).replace(/</g, '\\u003c'),
  SVG: svg,
};
// Read the template, replace every {{NAME}} with vars.NAME (unknown names are left as-is), then save.
const tpl = fs.readFileSync(path.join(ROOT, 'views', 'index.html'), 'utf8');
const html = tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
fs.writeFileSync(path.join(PUBLIC, 'index.html'), html);
console.log(`Built public/index.html (${html.length} bytes)`);
