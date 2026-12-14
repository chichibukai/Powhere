import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const ASSETS = path.join(PUBLIC, 'assets');
const API = process.env.OUTAGES_API || 'https://eulclavie.com/demowebsites/veco-outage/outages.json';

const h = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
const ver = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(ASSETS, f))).digest('hex').slice(0, 8);
const url = (f) => `/assets/${f}?v=${ver(f)}`;

const imports = {};
for (const f of fs.readdirSync(path.join(ASSETS, 'js')).filter((n) => n.endsWith('.js')).sort()) {
  imports[`/assets/js/${f}`] = url(`js/${f}`);
}

let svg = '';
try { svg = fs.readFileSync(path.join(ROOT, 'cebu-map.svg'), 'utf8'); } catch {}
svg = svg.replace(/^\s*<\?xml[^>]*\?>\s*/, '') ||
  '<p style="padding:16px">Map file (cebu-map.svg) not found.</p>';

const vars = {
  CSS: h(url('style.css')),
  APP_JS: h(url('js/app.js')),
  API: h(API),
  IMPORTMAP: JSON.stringify({ imports }).replace(/</g, '\\u003c'),
  SVG: svg,
};
const tpl = fs.readFileSync(path.join(ROOT, 'views', 'index.html'), 'utf8');
const html = tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
fs.writeFileSync(path.join(PUBLIC, 'index.html'), html);
console.log(`Built public/index.html (${html.length} bytes)`);
