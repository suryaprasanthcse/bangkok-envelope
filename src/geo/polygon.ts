import type { Vec2 } from './projection';

/** Signed shoelace area (positive for counter-clockwise rings). */
export function signedArea(ring: readonly Vec2[]): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

export function ringArea(ring: readonly Vec2[]): number {
  return Math.abs(signedArea(ring));
}
