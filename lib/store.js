// Storage for feedback + crowd reports.
// Vercel's filesystem is read-only/ephemeral, so on Vercel this uses Upstash Redis
// (Vercel Marketplace -> Upstash Redis; sets KV_REST_API_URL / KV_REST_API_TOKEN).
// Without Redis env vars it falls back to JSON-lines files (local dev only; lost on Vercel).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { Redis } from '@upstash/redis';

// Password for /results?key=... — set the ADMIN_KEY env var in Vercel.
export const ADMIN_KEY = process.env.ADMIN_KEY || 'change-me';

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const redis = REDIS_URL && REDIS_TOKEN
  ? new Redis({ url: REDIS_URL, token: REDIS_TOKEN, automaticDeserialization: false })
  : null;
// redis is null when no Redis settings are found -> everything below falls back to local files.
export const usingRedis = !!redis;

// Where local files go when not using Redis: ./data in local dev, the temp folder on Vercel
// (temp files on Vercel disappear quickly, which is why Redis is needed in production).
const DATA_DIR = process.env.DATA_DIR || path.join(process.env.VERCEL ? os.tmpdir() : process.cwd(), 'data');
const fileFor = (name) => { fs.mkdirSync(DATA_DIR, { recursive: true }); return path.join(DATA_DIR, name); };
// Redis key name for a 'file', e.g. 'crowd.jsonl' -> 'cebu:crowd.jsonl'.
const rkey = (name) => `cebu:${name}`;

// parse(text) -> the JSON object, or null if the text is broken or not an object.
const parse = (s) => { try { const r = JSON.parse(s); return r && typeof r === 'object' && !Array.isArray(r) ? r : null; } catch { return null; } };

// appendRow('crowd.jsonl', { ts, ... }) -> saves one row. Returns true on success, false on failure.
// Each row gets a random 'id' so two identical rows are still stored separately.
// In Redis, rows live in a "sorted set" sorted by their timestamp (ts). That makes
// "give me rows newer than X" and "delete rows older than X" very fast.
// In file mode, each row is one line of JSON ("JSON lines" = .jsonl).
export async function appendRow(name, row) {
  try {
    const full = { ...row, id: crypto.randomBytes(4).toString('hex') };
    if (redis) {
      await redis.zadd(rkey(name), { score: full.ts ?? Math.floor(Date.now() / 1000), member: JSON.stringify(full) });
    } else {
      fs.appendFileSync(fileFor(name), JSON.stringify(full) + '\n');
    }
    return true;
  } catch (e) {
    console.error('appendRow failed', e);
    return false;
  }
}

// Rows with ts >= since (default: all).
export async function readRows(name, since = 0) {
  try {
    if (redis) {
      const raw = await redis.zrange(rkey(name), since, '+inf', { byScore: true });
      return raw.map((s) => parse(typeof s === 'string' ? s : JSON.stringify(s))).filter(Boolean);
    }
    const text = fs.existsSync(fileFor(name)) ? fs.readFileSync(fileFor(name), 'utf8') : '';
    return text.split('\n').filter((l) => l.trim()).map(parse).filter((r) => r && (r.ts ?? 0) >= since);
  } catch (e) {
    console.error('readRows failed', e);
    return [];
  }
}

// Drop rows older than `since`.
export async function pruneRows(name, since) {
  try {
    if (redis) {
      await redis.zremrangebyscore(rkey(name), '-inf', `(${since}`);
      return;
    }
    const keep = await readRows(name, since);
    fs.writeFileSync(fileFor(name), keep.map((r) => JSON.stringify(r)).join('\n') + (keep.length ? '\n' : ''));
  } catch { /* ignore */ }
}

// Anonymous per-device id (salted hashed IP) used only for spam limits. Never sent to the browser.
const SALT = process.env.SALT || process.env.ADMIN_KEY || 'cebu-brownout';
// How it works: take the visitor's IP (from the x-forwarded-for header on Vercel),
// mix it with a secret SALT using HMAC-SHA256, keep 16 characters.
// Same device -> same id, but the real IP can't be read back from it.
export function clientId(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = fwd || req.socket?.remoteAddress || '';
  return crypto.createHmac('sha256', SALT).update(ip).digest('hex').slice(0, 16);
}

// cleanText(value, maxLength) -> safe short text for notes/names.
// Non-text values become '', runs of spaces/newlines become a single space, then it is cut to
// maxLength characters. Array.from() is used so emoji aren't cut in half.
export function cleanText(v, max) {
  const s = (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') ? String(v) : '';
  return Array.from(s.replace(/\s+/g, ' ').trim()).slice(0, max).join('');
}
