import type { Vec2 } from './projection';

// PLAN Appendix A shapes, local metres; the road side is y < 0.
/** R1: rectangle 40 × 50 m (2,000 m²). */
export const R1: Vec2[] = [
  [0, 0],
  [40, 0],
  [40, 50],
  [0, 50],
];

/** L1: L-shape (2,700 m²), reflex corner at (30, 30). */
export const L1: Vec2[] = [
  [0, 0],
  [60, 0],
  [60, 30],
  [30, 30],
  [30, 60],
  [0, 60],
];
