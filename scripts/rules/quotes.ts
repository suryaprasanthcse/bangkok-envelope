// Quote check: every quoteTh must occur in sources/text/<source>.txt (BLUEPRINT §10, gate G2.2).
// Comparison ignores all whitespace (extraction leaves line-break spaces inside Thai words) and applies the
// same character normalisation as scripts/extract/extract.py (NFC, Thai digits, sara am).
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const THAI_DIGITS = '๐๑๒๓๔๕๖๗๘๙';

export function normaliseForQuote(s: string): string {
  let t = s.normalize('NFC').replace(/[๐-๙]/g, (d) => String(THAI_DIGITS.indexOf(d)));
  t = t.replace(/ํ([่-๋])า/g, '$1ำ').replace(/([่-๋])ํา/g, '$1ำ');
  t = t.replace(/ํา/g, 'ำ');
  return t.replace(/\s+/g, '');
}

export interface SourcePages {
  /** normalised text per PDF page (1-based); index 0 unused */
  pages: string[];
}

const cache = new Map<string, SourcePages>();

export function loadSource(root: string, sourceId: string): SourcePages | null {
  const hit = cache.get(sourceId);
  if (hit) return hit;
  const p = join(root, 'sources', 'text', `${sourceId}.txt`);
  if (!existsSync(p)) return null;
  const raw = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
  const pages: string[] = [''];
  const re = /\[\[P(\d+)\]\]/g;
  let m: RegExpExecArray | null;
  const marks: { n: number; at: number; end: number }[] = [];
  while ((m = re.exec(raw))) marks.push({ n: Number(m[1]), at: m.index, end: m.index + m[0].length });
  marks.forEach((mk, i) => {
    const next = i + 1 < marks.length ? marks[i + 1].at : raw.length;
    pages[mk.n] = normaliseForQuote(raw.slice(mk.end, next));
  });
  const sp = { pages };
  cache.set(sourceId, sp);
  return sp;
}

/** Returns the 1-based page where the quote occurs (the given page if stated), or null if not found there. */
export function findQuote(root: string, sourceId: string, quote: string, page?: number): number | null {
  const src = loadSource(root, sourceId);
  if (!src) return null;
  const q = normaliseForQuote(quote);
  if (page !== undefined) return src.pages[page]?.includes(q) ? page : null;
  for (let i = 1; i < src.pages.length; i++) if (src.pages[i]?.includes(q)) return i;
  return null;
}
