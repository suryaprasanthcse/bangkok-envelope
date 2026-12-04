// G0.1 and G0.2: manifold spike, two-shape check (PLAN Appendix A, A2 and A5).
import { beforeAll, describe, expect, it } from 'vitest';
import { loadManifold, type ManifoldToplevel } from '../../src/geo/manifold';
import { runSpike, type SpikeResult } from '../../src/geo/spike';
import { toLocal, toLonLat, SITE_ORIGIN } from '../../src/geo/projection';

const within = (actual: number, expected: number, relTol: number) =>
  Math.abs(actual - expected) <= Math.abs(expected) * relTol;

let wasm: ManifoldToplevel;
let r: SpikeResult;
beforeAll(async () => {
  wasm = await loadManifold();
  r = runSpike(wasm);
});

describe('G0.1 inset slice areas (6 m, round join, z = 1 m)', () => {
  it('R1 = 1,064.00 m² ± 0.5 % (A2)', () => {
    expect(within(r.r1InsetSliceArea, 1064.0, 0.005)).toBe(true);
  });
  it('L1 = 1,411.73 m² ± 0.5 % (A5; round join at the reflex corner)', () => {
    expect(within(r.l1InsetSliceArea, 1411.73, 0.005)).toBe(true);
    // A miter join would give 1,404.00: make sure we are on the round-join side.
    expect(r.l1InsetSliceArea).toBeGreaterThan(1408);
  });
});

describe('G0.2 trimByPlane z ≤ 2(30 + y) on the R1 prism (6 m inset)', () => {
  it('height at (20, 6) = 72.0 ± 0.05 m', () => {
    expect(Math.abs(r.r1PlaneHeightAt20_6 - 72.0)).toBeLessThanOrEqual(0.05);
  });
  it('height at (20, 44) = 148.0 ± 0.05 m', () => {
    expect(Math.abs(r.r1PlaneHeightAt20_44 - 148.0)).toBeLessThanOrEqual(0.05);
  });
  it('volume equals the analytic wedge: 28 × ∫(2(30+y)) dy over y∈[6,44]', () => {
    const analytic = 28 * (2 * 30 * 38 + (44 * 44 - 6 * 6));
    expect(within(r.r1TrimmedVolume, analytic, 0.001)).toBe(true);
  });
});

describe('projection round trip (D-019)', () => {
  it('origin maps to (0, 0) and back within 1 mm', () => {
    const o = toLocal([SITE_ORIGIN.lon, SITE_ORIGIN.lat]);
    expect(Math.hypot(o[0], o[1])).toBeLessThan(1e-6);
    const back = toLocal(toLonLat([123.4, -567.8]));
    expect(Math.hypot(back[0] - 123.4, back[1] + 567.8)).toBeLessThan(1e-3);
  });
});

// Print the numbers for the PROGRESS log.
it('report', () => {
  console.log(
    `G0 numbers: R1 ${r.r1InsetSliceArea.toFixed(2)} · L1 ${r.l1InsetSliceArea.toFixed(2)} · h(20,6) ${r.r1PlaneHeightAt20_6.toFixed(3)} · h(20,44) ${r.r1PlaneHeightAt20_44.toFixed(3)}`,
  );
});
