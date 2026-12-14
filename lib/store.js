import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { Redis } from '@upstash/redis';

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const redis = REDIS_URL && REDIS_TOKEN
  ? new Redis({ url: REDIS_URL, token: REDIS_TOKEN, automaticDeserialization: false })
  : null;
export const usingRedis = !!redis;

const DATA_DIR = process.env.DATA_DIR || path.join(process.env.VERCEL ? os.tmpdir() : process.cwd(), 'data');
const fileFor = (name) => { fs.mkdirSync(DATA_DIR, { recursive: true }); return path.join(DATA_DIR, name); };
const rkey = (name) => `cebu:${name}`;

const parse = (s) => { try { const r = JSON.parse(s); return r && typeof r === 'object' && !Array.isArray(r) ? r : null; } catch { return null; } };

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

export async function pruneRows(name, since) {
  try {
    if (redis) {
      await redis.zremrangebyscore(rkey(name), '-inf', `(${since}`);
      return;
    }
    const keep = await readRows(name, since);
    fs.writeFileSync(fileFor(name), keep.map((r) => JSON.stringify(r)).join('\n') + (keep.length ? '\n' : ''));
  } catch {}
}

const SALT = process.env.SALT || 'cebu-brownout';
export function clientId(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = fwd || req.socket?.remoteAddress || '';
  return crypto.createHmac('sha256', SALT).update(ip).digest('hex').slice(0, 16);
}

export function cleanText(v, max) {
  const s = (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') ? String(v) : '';
  return Array.from(s.replace(/\s+/g, ' ').trim()).slice(0, max).join('');
}
