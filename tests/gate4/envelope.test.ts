import fc from 'fast-check';
import { performance } from 'node:perf_hooks';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  buildEnvelope,
  buildRegime,
  envelopeHeightAt,
  envelopeSlice,
  heightPlan,
} from '../../src/engine/envelope';
import type { PlotInput, SiteContext } from '../../src/engine/types';
import { L1, R1 } from '../../src/geo/fixtures';
import { loadManifold, type ManifoldToplevel } from '../../src/geo/manifold';
import { ringArea, signedArea } from '../../src/geo/polygon';
import type { Vec2 } from '../../src/geo/projection';
import { rowWidthProblem } from '../../src/engine/assumptions';

let wasm: ManifoldToplevel;
beforeAll(async () => {
  wasm = await loadManifold();
});

function plot(ring: Vec2[], w: number, type: PlotInput['type'] = 'condo'): PlotInput {
  return {
    ring,
    edges: ring.map((_, i) => (i === 0 ? { kind: 'road', roadId: 'A' } : { kind: 'private' })),
    roads: [{ id: 'A', name: 'Road A', rowWidth: w, continuesThrough: true, l2Listed: false }],
    type,
  };
}

function areaNear(actual: number, expected: number) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(expected * 0.005 + 1e-6);
}

describe('G4 golden fixtures', () => {
  it.each([
    {
      name: 'A2 R1',
      ring: R1,
      hr: 1064,
      lr23: 1530,
      lr9: 1656,
      end: [20, 44] as Vec2,
      height: 148,
      gfa: 12000,
      open: 600,
      coverage: 1400,
      parking: 100,
    },
    {
      name: 'A5 L1',
      ring: L1,
      hr: 1411.73,
      lr23: 2071.93,
      lr9: undefined,
      end: [12, 54] as Vec2,
      height: 168,
      gfa: 16200,
      open: 810,
      coverage: 1890,
      parking: 135,
    },
  ])('$name on a 30 m road', ({ ring, hr, lr23, lr9, end, height, gfa, open, coverage, parking }) => {
    const result = buildEnvelope(wasm, plot(ring, 30));
    expect(result.regimesAllowed).toEqual(['LR9', 'LR23', 'HR']);
    expect(result.selectedRegime).toBe('HR');
    const high = result.regimes.HR;
    areaNear(high.steps[3].footprintArea, hr);
    areaNear(result.regimes.LR23.steps[3].footprintArea, lr23);
    if (lr9 !== undefined) areaNear(result.regimes.LR9.steps[3].footprintArea, lr9);
    expect(envelopeHeightAt(high.steps[8], [12, 6])).toBeCloseTo(72, 1);
    expect(envelopeHeightAt(high.steps[8], end)).toBeCloseTo(height, 1);
    expect(result.limits).toMatchObject({
      gfaMax: gfa,
      gfaBinding: 'FAR',
      openSpaceReq: open,
      coverageMax: coverage,
      parkingRequired: parking,
      parkingAllocated: parking,
    });
    expect(result.limits.heightMax).toBeCloseTo(height, 1);
    areaNear(
      high.coverageBand.reduce((total, ring) => total + signedArea(ring), 0),
      open,
    );
  });

  it('A2b uses the office operating-area cap and OSR', () => {
    const { limits } = buildEnvelope(wasm, plot(R1, 30, 'office'));
    expect(limits).toMatchObject({
      gfaMax: 10000,
      gfaBinding: 'office tier',
      openSpaceReq: 500,
      coverageMax: 1500,
      parkingRequired: 119,
      parkingAllocated: 120,
    });
    expect(limits.parkingAllocated).toBeGreaterThanOrEqual(limits.parkingRequired);
  });

  it.each([
    {
      name: 'A3 R1',
      ring: R1,
      lr23: 1496,
      lr9: 1620,
      z192: 1475.6,
      z224: 1421.2,
      open: 600,
      coverage: 1400,
      achievable: 9800,
    },
    {
      name: 'A6 L1',
      ring: L1,
      lr23: 2017.93,
      lr9: undefined,
      z192: 1985.53,
      z224: 1899.13,
      open: 810,
      coverage: 1890,
      achievable: 9999.99,
    },
  ])('$name on a 6 m soi', ({ ring, lr23, lr9, z192, z224, open, coverage, achievable }) => {
    const result = buildEnvelope(wasm, plot(ring, 6));
    expect(result.regimesAllowed).toEqual(['LR9', 'LR23']);
    expect(result.regimeReasons.HR).toBe('needs a road ≥ 10 m');
    expect(result.regimes.HR.steps[4].volume).toBe(0);
    expect(result.selectedRegime).toBe('LR23');
    const low = result.regimes.LR23;
    areaNear(low.steps[3].footprintArea, lr23);
    if (lr9 !== undefined) areaNear(result.regimes.LR9.steps[3].footprintArea, lr9);
    areaNear(envelopeSlice(wasm, low.steps[8], 19.2).area, z192);
    areaNear(envelopeSlice(wasm, low.steps[8], 22.4).area, z224);
    expect(envelopeHeightAt(low.steps[8], [20, 3])).toBeCloseTo(18, 1);
    expect(envelopeHeightAt(low.steps[8], [20, 5.5])).toBeCloseTo(23, 1);
    expect(result.limits).toMatchObject({
      gfaMax: 9999.99,
      gfaBinding: 'extra-large threshold',
      openSpaceReq: open,
      coverageMax: coverage,
    });
    expect(low.achievableGfa).toBeCloseTo(achievable, 2);
    expect(buildEnvelope(wasm, plot(ring, 6, 'office')).limits.gfaMax).toBe(1000);
  });

  it('A7 uses the wider road at the corner and falls back when the building exceeds the length limit', () => {
    const input = plot(R1, 30);
    input.roads.push({ ...input.roads[0], id: 'B', name: 'Road B', rowWidth: 8 });
    input.edges[3] = { kind: 'road', roadId: 'B' };
    const result = buildEnvelope(wasm, input);
    expect(result.regimes.HR.steps[5].heightPlan?.case).toBe('corner');
    expect(envelopeHeightAt(result.regimes.HR.steps[8], [6, 6])).toBeCloseTo(72, 1);
    areaNear(result.regimes.HR.steps[3].footprintArea, 1064);
    areaNear(result.regimes.LR23.steps[3].footprintArea, 1575);
    const footprint: Vec2[] = [
      [6, 6],
      [34, 6],
      [34, 44],
      [6, 44],
    ];
    expect(heightPlan(input, {}, footprint).case).toBe('corner');
    expect(
      heightPlan(input, {}, [
        [6, 0],
        [6, 61],
      ]).case,
    ).toBe('minimum');
    const fallback = buildRegime(
      wasm,
      input,
      'HR',
      {},
      {
        buildingFootprint: [
          [6, 0],
          [6, 61],
        ],
      },
    );
    expect(envelopeHeightAt(fallback.steps[8], [6, 6])).toBeCloseTo(28, 1);
  });

  it('A8 removes the water strip once and applies both provisional riverside bands', () => {
    const ring: Vec2[] = [
      [0, 0],
      [40, 0],
      [40, 60],
      [0, 60],
    ];
    const input = plot(ring, 30);
    input.edges[0] = { kind: 'water', widthClass: 'ge10' };
    const site: SiteContext = {
      riversideBankLines: [
        [
          [-100, 0],
          [140, 0],
        ],
      ],
    };
    const result = buildRegime(wasm, input, 'HR', site, { enabledCuts: ['E1', 'E6'] });
    areaNear(result.steps[1].removedArea, 240);
    expect(result.steps[6].status).toBe('I');
    for (const [z, expected] of [
      [5, 2160],
      [10, 1800],
      [20, 600],
    ]) {
      areaNear(envelopeSlice(wasm, result.steps[6], z).area, expected);
    }
    const off = buildRegime(wasm, { ...input, options: { riversideProvisional: false } }, 'HR', site, {
      enabledCuts: ['E1', 'E6'],
    });
    areaNear(envelopeSlice(wasm, off.steps[6], 20).area, 2160);
  });

  it('A8 applies the Taksin caps to the circle and annulus', () => {
    const input = plot(
      [
        [100, -50],
        [200, -50],
        [200, 50],
        [100, 50],
      ],
      30,
    );
    const result = buildRegime(wasm, input, 'HR', { taksinCenter: [0, 0] }, { enabledCuts: ['E6'] });
    // Independently integrate the exact circular boundary across the rectangle.
    const outside = (radius: number, right: number) => {
      let area = 0;
      for (let y = -49.975; y < 50; y += 0.05) {
        area += 0.05 * Math.max(0, right - Math.max(100, Math.sqrt(radius ** 2 - y ** 2)));
      }
      return area;
    };
    areaNear(envelopeSlice(wasm, result.steps[6], 20).area, outside(200, 200));
    areaNear(envelopeSlice(wasm, result.steps[6], 30).area, outside(300, 200));
    const outsideBoth = buildRegime(
      wasm,
      plot(
        [
          [100, -50],
          [310, -50],
          [310, 50],
          [100, 50],
        ],
        30,
      ),
      'HR',
      { taksinCenter: [0, 0] },
      { enabledCuts: ['E6'] },
    );
    areaNear(envelopeSlice(wasm, outsideBoth.steps[6], 30).area, outside(300, 310));
  });

  it.each([
    [499, true],
    [501, false],
  ] as const)('A8 uses the closest platform edge at %s m', (distance, near) => {
    const x = 40 + distance;
    const platform: Vec2[] = [
      [x, 10],
      [x + 10, 10],
      [x + 10, 20],
      [x, 20],
    ];
    const site: SiteContext = {
      stations: [
        { operating: true, location: [1000, 10], platforms: [{ kind: 'polygon', rings: [platform] }] },
      ],
    };
    const result = buildEnvelope(wasm, plot(R1, 6, 'office'), site);
    expect(result.nearStation).toBe(near);
    expect(result.limits.gfaMax).toBe(near ? 9999.99 : 1000);
    expect(
      buildEnvelope(wasm, plot(R1, 6, 'office'), {
        stations: [{ ...site.stations![0], operating: false }],
      }).nearStation,
    ).toBe(false);
  });

  it('measures planned ROW setbacks and the plane from the replacement frontage (D-005)', () => {
    const input = plot(R1, 30);
    input.roads[0].plannedRowLine = [
      [0, 4],
      [40, 4],
    ];
    input.roads[0].l2Listed = true;
    const result = buildRegime(wasm, input, 'HR');
    areaNear(result.steps[1].footprintArea, 40 * 44);
    // Both strips cover part of this plot, so E1 lists both rules (D-044).
    expect(result.steps[1].ruleIds).toEqual(['Z10', 'Z9']);
    areaNear(result.steps[3].footprintArea, 28 * 34);
    expect(envelopeHeightAt(result.steps[8], [20, 10])).toBeCloseTo(72, 1);
  });

  it('uses the longer standard setback on water and treats missing road widths as input errors', () => {
    const input = plot(R1, 30);
    input.edges[2] = { kind: 'water', widthClass: 'large' };
    areaNear(buildRegime(wasm, input, 'HR').steps[1].removedArea, 40 * 12);
    input.roads[0].rowWidth = null;
    expect(() => buildEnvelope(wasm, input)).toThrow('Enter a ROW width for Road A');
  });

  it('checks facing-road and wide-road conditions (D-006)', () => {
    const input = plot(R1, 30);
    input.roads.push({ ...input.roads[0], id: 'B', rowWidth: 8 });
    input.edges[2] = { kind: 'road', roadId: 'B' };
    expect(heightPlan(input).case).toBe('facing');
    expect(
      heightPlan(input, {}, [
        [0, 0],
        [61, 0],
      ]).case,
    ).toBe('minimum');
    expect(
      heightPlan(input, {}, [
        [0, 0],
        [60, 0],
      ]).case,
    ).toBe('facing');
    const wide = {
      id: 'C',
      rowWidth: 80,
      accessWidth: 12,
      nearRowLine: [
        [0, -100],
        [40, -100],
      ] as Vec2[],
    };
    expect(heightPlan(plot(R1, 30), { wideRoads: [wide] }).planes[0].roadId).toBe('C');
    expect(heightPlan(plot(R1, 30), { wideRoads: [{ ...wide, accessWidth: 11 }] }).planes[0].roadId).toBe(
      'A',
    );
  });
});

const radialPolygon = fc
  .array(fc.integer({ min: 3000, max: 8000 }), { minLength: 4, maxLength: 30 })
  .map((radii): Vec2[] =>
    radii.map((radius, i) => {
      const angle = (2 * Math.PI * i) / radii.length;
      return [(radius * Math.cos(angle)) / 100, (radius * Math.sin(angle)) / 100];
    }),
  );

describe('G4 geometry invariants and performance', () => {
  it('only removes volume, stays inside the preceding solid, and slices shrink with height', () => {
    fc.assert(
      fc.property(
        radialPolygon,
        fc.boolean(),
        fc.constantFrom('LR9', 'LR23', 'HR'),
        (ring, clockwise, regime) => {
          const input = plot(clockwise ? [...ring].reverse() : ring, clockwise ? 6 : 30);
          const result = buildRegime(wasm, input, regime, {}, { phase: 'A' });
          const { Manifold, Mesh } = wasm;
          const solids = result.steps.map(({ mesh }) => Manifold.ofMesh(new Mesh(mesh)));
          try {
            expect(result.steps[0].footprintArea).toBeCloseTo(ringArea(ring), 2);
            for (let i = 1; i < solids.length; i++) {
              expect(result.steps[i].volume).toBeLessThanOrEqual(result.steps[i - 1].volume + 1e-4);
              const outside = solids[i].subtract(solids[i - 1]);
              try {
                expect(outside.volume()).toBeLessThan(0.1);
              } finally {
                outside.delete();
              }
            }
            for (let i = 0; i < solids.length; i++) {
              let below = result.steps[i].footprintArea;
              for (let z = 1; z < result.steps[i].heightMax + 4; z += 4) {
                const slice = solids[i].slice(z);
                try {
                  const area = slice.area();
                  expect(area).toBeLessThanOrEqual(below + 1e-3);
                  below = area;
                } finally {
                  slice.delete();
                }
              }
            }
          } finally {
            solids.forEach((solid) => solid.delete());
          }
        },
      ),
      { numRuns: 35, seed: 20261204 },
    );
  });

  it('keeps Phase A p95 below 30 ms on a 30-vertex plot', () => {
    const ring: Vec2[] = Array.from({ length: 30 }, (_, i) => {
      const angle = (i / 30) * 2 * Math.PI;
      const radius = i % 2 === 0 ? 65 : 45;
      return [radius * Math.cos(angle), radius * Math.sin(angle)];
    });
    const input = plot(ring, 30);
    const run = () => buildRegime(wasm, input, 'HR', {}, { phase: 'A' });
    for (let i = 0; i < 10; i++) run();
    const times = Array.from({ length: 45 }, () => {
      const start = performance.now();
      run();
      return performance.now() - start;
    }).sort((a, b) => a - b);
    const p95 = times[Math.ceil(times.length * 0.95) - 1];
    console.info(`Phase A p95: ${p95.toFixed(2)} ms`);
    expect(p95).toBeLessThan(30);
  });
});

describe('road width plausibility (D-041)', () => {
  it('refuses ROW widths outside 1–100 m and accepts the bounds', async () => {
    const wasm = await loadManifold();
    const input = plot(R1, 30);
    for (const w of [0.5, 150, 0, -3, Number.NaN]) {
      input.roads[0].rowWidth = w;
      expect(rowWidthProblem('Road A', w)).not.toBeNull();
      expect(() => buildEnvelope(wasm, input)).toThrow(/Road A/);
    }
    for (const w of [1, 100]) {
      input.roads[0].rowWidth = w;
      expect(rowWidthProblem('Road A', w)).toBeNull();
      expect(buildEnvelope(wasm, input).limits.gfaMax).toBeGreaterThan(0);
    }
    input.roads[0].rowWidth = 150;
    expect(() => buildEnvelope(wasm, input)).toThrow('must be between 1 and 100 m (entered 150 m)');
  });
});
