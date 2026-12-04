// Small geometry helpers for the site builder (local metres via src/geo/projection.ts).
import type { CrossSection } from 'manifold-3d';
import { loadManifold, type ManifoldToplevel } from '../../src/geo/manifold.ts';
import { toLocal, toLonLat, type Vec2 } from '../../src/geo/projection.ts';

export type { Vec2 };
export { toLocal, toLonLat };

let wasm: ManifoldToplevel;
export async function mf(): Promise<ManifoldToplevel> {
  wasm ??= await loadManifold();
  return wasm;
}

export const THAI_DIGITS = '๐๑๒๓๔๕๖๗๘๙';
export function thaiDigits(s: string): string {
  return s.replace(/[๐-๙]/g, (d) => String(THAI_DIGITS.indexOf(d)));
}

export const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
export const r7 = (v: number): number => Math.round(v * 1e7) / 1e7;

export function signedArea(ring: readonly Vec2[]): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

export function openRing(ring: Vec2[]): Vec2[] {
  const a = ring[0];
  const b = ring[ring.length - 1];
  return a[0] === b[0] && a[1] === b[1] ? ring.slice(0, -1) : ring;
}

export function pointInRing(p: Vec2, ring: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function distPointSeg(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

export function distPointLine(p: Vec2, line: readonly Vec2[]): number {
  let d = Infinity;
  for (let i = 0; i + 1 < line.length; i++) d = Math.min(d, distPointSeg(p, line[i], line[i + 1]));
  return d;
}

/** GeoJSON Polygon / MultiPolygon coordinates (lon/lat) → local rings (outer and holes, open). */
export function geoToLocalRings(geometry: { type: string; coordinates: unknown }): Vec2[][] {
  const polys =
    geometry.type === 'Polygon'
      ? [geometry.coordinates as number[][][]]
      : geometry.type === 'MultiPolygon'
        ? (geometry.coordinates as number[][][][])
        : [];
  return polys.flatMap((poly) => poly.map((ring) => openRing(ring.map((c) => toLocal([c[0], c[1]])))));
}

/** Local rings → CrossSection (even-odd, so holes subtract). */
export async function toCS(rings: Vec2[][]): Promise<CrossSection> {
  const { CrossSection } = await mf();
  return new CrossSection(rings, 'EvenOdd');
}

/** CrossSection → GeoJSON MultiPolygon coordinates in lon/lat (holes assigned to their outer ring). */
export function csToMultiPolygon(cs: CrossSection): number[][][][] {
  const contours = cs.toPolygons().map((p) => p.map((v) => [v[0], v[1]] as Vec2));
  const outers = contours.filter((c) => signedArea(c) > 0);
  const holes = contours.filter((c) => signedArea(c) < 0);
  const polys = outers.map((o) => [o]);
  for (const h of holes) {
    const owner = polys.find((p) => pointInRing(h[0], p[0]));
    if (owner) owner.push(h);
  }
  return polys.map((p) =>
    p.map((ring) => {
      const ll = ring.map((v) => toLonLat(v)).map(([x, y]) => [r7(x), r7(y)]);
      return [...ll, ll[0]];
    }),
  );
}

/** Buffer polylines (local metres) by d with round caps and joins. */
export async function bufferLines(lines: Vec2[][], d: number): Promise<CrossSection> {
  const { CrossSection } = await mf();
  const thin: Vec2[][] = [];
  const w = 0.005;
  for (const l of lines) {
    for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-6) continue;
      const nx = (-(b[1] - a[1]) / len) * w;
      const ny = ((b[0] - a[0]) / len) * w;
      thin.push([
        [a[0] + nx, a[1] + ny],
        [a[0] - nx, a[1] - ny],
        [b[0] - nx, b[1] - ny],
        [b[0] + nx, b[1] + ny],
      ]);
    }
  }
  const base = new CrossSection(
    thin.map((r) => (signedArea(r) < 0 ? [...r].reverse() : r)),
    'Positive',
  );
  const segs = Math.max(16, Math.ceil((2 * Math.PI) / (2 * Math.acos(1 - 0.05 / Math.max(d, 0.1)))));
  return base.offset(d, 'Round', 2, segs);
}

export async function circle(center: Vec2, radius: number): Promise<CrossSection> {
  const { CrossSection } = await mf();
  const n = Math.ceil((2 * Math.PI) / (2 * Math.acos(1 - 0.05 / radius)));
  const ring: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n;
    ring.push([center[0] + radius * Math.cos(t), center[1] + radius * Math.sin(t)]);
  }
  return new CrossSection([ring]);
}
