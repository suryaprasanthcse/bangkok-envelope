import type { Vec2 } from './projection';

/** Signed shoelace area (positive for counter-clockwise rings). */
export function signedArea(ring: readonly Vec2[]): number {
  if (ring.length === 0) return 0;
  const [originX, originY] = ring[0];
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    s += (x1 - originX) * (y2 - originY) - (x2 - originX) * (y1 - originY);
  }
  return s / 2;
}

export function ringArea(ring: readonly Vec2[]): number {
  return Math.abs(signedArea(ring));
}

export interface Segment {
  a: Vec2;
  b: Vec2;
}

export const GEOMETRY_EPSILON = 1e-7;

export function dot(a: Vec2, b: Vec2): number {
  return a[0] * b[0] + a[1] * b[1];
}

export function subtract(a: Vec2, b: Vec2): Vec2 {
  return [a[0] - b[0], a[1] - b[1]];
}

export function segmentLength({ a, b }: Segment): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

export function unitDirection(segment: Segment): Vec2 {
  const [dx, dy] = subtract(segment.b, segment.a);
  const length = Math.hypot(dx, dy);
  return [dx / length, dy / length];
}

export function samePoint(a: Vec2, b: Vec2): boolean {
  return Math.hypot(a[0] - b[0], a[1] - b[1]) <= GEOMETRY_EPSILON;
}

export function lineSegments(line: readonly Vec2[]): Segment[] {
  return line.slice(1).flatMap((b, i) => (samePoint(line[i], b) ? [] : [{ a: line[i], b }]));
}

export function openRing(ring: readonly Vec2[]): readonly Vec2[] {
  return ring.length > 1 && samePoint(ring[0], ring[ring.length - 1]) ? ring.slice(0, -1) : ring;
}

export function ringSegments(ring: readonly Vec2[]): Segment[] {
  const open = openRing(ring);
  return open.map((a, i) => ({ a, b: open[(i + 1) % open.length] }));
}

export function pointSegmentDistance(point: Vec2, segment: Segment): number {
  const ab = subtract(segment.b, segment.a);
  const ap = subtract(point, segment.a);
  const lengthSquared = dot(ab, ab);
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, dot(ap, ab) / lengthSquared));
  return Math.hypot(ap[0] - t * ab[0], ap[1] - t * ab[1]);
}

function cross(a: Vec2, b: Vec2): number {
  return a[0] * b[1] - a[1] * b[0];
}

export function segmentDistance(first: Segment, second: Segment): number {
  const u = subtract(first.b, first.a);
  const v = subtract(second.b, second.a);
  const ab = subtract(second.a, first.a);
  const det = cross(u, v);
  if (det !== 0) {
    const t = cross(ab, v) / det;
    const s = cross(ab, u) / det;
    if (t >= 0 && t <= 1 && s >= 0 && s <= 1) return 0;
  }
  return Math.min(
    pointSegmentDistance(first.a, second),
    pointSegmentDistance(first.b, second),
    pointSegmentDistance(second.a, first),
    pointSegmentDistance(second.b, first),
  );
}

/** Even-odd containment supports holes and multiple disjoint contours. */
export function pointInPolygon([x, y]: Vec2, rings: readonly (readonly Vec2[])[]): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < xi + ((xj - xi) * (y - yi)) / (yj - yi)) inside = !inside;
    }
  }
  return inside;
}

export function projectionSpan(points: readonly Vec2[], axis: Vec2): number {
  if (points.length === 0) return 0;
  let low = Infinity;
  let high = -Infinity;
  for (const point of points) {
    const projection = dot(point, axis);
    low = Math.min(low, projection);
    high = Math.max(high, projection);
  }
  return high - low;
}

/**
 * Plot area used for every limit (FAR cap, open space, coverage): the measured area floored to 0.01 m².
 * Flooring is the conservative direction, and it makes the displayed cap equal FAR × the displayed plot area.
 * The 1e-4 term absorbs floating-point noise (e.g. 1,999.99999999 m² for an exact 2,000 m² plot).
 */
export function areaForLimits(area: number): number {
  return Math.floor(area * 100 + 1e-4) / 100;
}
