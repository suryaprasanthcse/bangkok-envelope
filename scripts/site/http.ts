// Build-time HTTP for site data (CLAUDE.md rule 7): Overpass and BMA ArcGIS only, at most 1 request per second,
// every response cached under .cache/site/ (git-ignored), and a user agent that identifies no person.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const UA = 'bkk-y8-envelope-build/0.1 (static research tool; build-time fetch, cached)';
const ALLOWED_HOSTS = ['overpass-api.de', 'cpudgiapp.bangkok.go.th'];
const CACHE_DIR = join(process.cwd(), '.cache', 'site');
let last = 0;

async function throttle(): Promise<void> {
  const wait = last + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
}

export async function fetchCached(url: string, body?: string): Promise<string> {
  const host = new URL(url).hostname;
  if (!ALLOWED_HOSTS.includes(host)) throw new Error(`host not allowed by CLAUDE.md rule 7: ${host}`);
  mkdirSync(CACHE_DIR, { recursive: true });
  const key = createHash('sha256')
    .update(url + '\n' + (body ?? ''))
    .digest('hex')
    .slice(0, 24);
  const file = join(CACHE_DIR, `${key}.txt`);
  if (existsSync(file)) return readFileSync(file, 'utf8');
  let res: Response | null = null;
  let text = '';
  // Exponential backoff when the server says it is busy (Overpass asks for this).
  for (let attempt = 0; attempt < 5; attempt++) {
    await throttle();
    res = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: { 'User-Agent': UA, ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
      body,
    });
    text = await res.text();
    if (![429, 502, 503, 504].includes(res.status)) break;
    const wait = 10_000 * 2 ** attempt;
    console.warn(`${host} busy (${res.status}); retrying in ${wait / 1000} s`);
    await new Promise((r) => setTimeout(r, wait));
  }
  if (!res || !res.ok) throw new Error(`${res?.status} ${res?.statusText} for ${url}: ${text.slice(0, 200)}`);
  writeFileSync(file, text);
  return text;
}
