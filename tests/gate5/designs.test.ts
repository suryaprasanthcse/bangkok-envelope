import { beforeAll, describe, expect, it } from 'vitest';
import { checkDesign } from '../../src/check/check-design';
import { generateDesigns } from '../../src/designs/generate';
import { designTotals } from '../../src/designs/programme';
import type { Design } from '../../src/designs/types';
import { buildEnvelope } from '../../src/engine/envelope';
import type { PlotInput } from '../../src/engine/types';
import { L1, R1 } from '../../src/geo/fixtures';
import { loadManifold, type ManifoldToplevel } from '../../src/geo/manifold';
import type { Vec2 } from '../../src/geo/projection';

let wasm: ManifoldToplevel;
beforeAll(async () => {
  wasm = await loadManifold();
});

function plot(ring: Vec2[], width: number, type: PlotInput['type'], corner = false): PlotInput {
  return {
    ring,
    edges: ring.map((_, i) =>
      i === 0
        ? { kind: 'road', roadId: 'A' }
        : corner && i === ring.length - 1
          ? { kind: 'road', roadId: 'B' }
          : { kind: 'private' },
    ),
    roads: [
      { id: 'A', name: 'Road A', rowWidth: width, continuesThrough: true, l2Listed: false },
      ...(corner ? [{ id: 'B', name: 'Road B', rowWidth: 8, continuesThrough: true, l2Listed: false }] : []),
    ],
    type,
  };
}

const fixtures = [
  { name: 'A2 rectangle on 30 m', ring: R1, width: 30 },
  { name: 'A3 rectangle on 6 m', ring: R1, width: 6 },
  { name: 'A5 L-shape on 30 m', ring: L1, width: 30 },
  { name: 'A6 L-shape on 6 m', ring: L1, width: 6 },
  { name: 'A7 corner', ring: R1, width: 30, corner: true },
];

describe('G5 designs and independent checks', () => {
  it.each(
    fixtures.flatMap((fixture) => (['condo', 'office'] as const).map((type) => ({ ...fixture, type }))),
  )('$name ($type) has two geometric concepts with passing checklists', ({ ring, width, type, corner }) => {
    const input = plot(ring, width, type, corner);
    const envelope = buildEnvelope(wasm, input);
    const designs = generateDesigns(wasm, input, envelope).designs;
    expect(designs.length).toBeGreaterThanOrEqual(2);
    for (const design of designs) {
      const { items } = checkDesign(wasm, input, design);
      expect(items.filter(({ result }) => result !== 'pass' && result !== 'info')).toEqual([]);
      expect(items.find((item) => item.id === 'frontage')?.value).toBe('on a public way');
      const totals = designTotals(wasm, input, design);
      const byUse = Object.values(totals.byUse).reduce((sum, area) => sum + area, 0);
      expect(totals.floorAreas.reduce((sum, area) => sum + area, 0)).toBeCloseTo(totals.gfa, 2);
      expect(byUse).toBeCloseTo(totals.gfa, 2);
      expect(totals.parkingAllocated).toBeGreaterThanOrEqual(totals.parkingRequired);
      expect(totals.openSpace).toBeGreaterThanOrEqual(totals.openSpaceRequired - 0.01);
      expect(totals.gfa).toBeLessThanOrEqual(envelope.regimes[design.regime].limits.gfaMax + 0.01);
    }
  });

  it('A2b: a full-cap office provides 7,120 m² of office, 119 required and 120 allocated spaces', () => {
    const input = plot(R1, 30, 'office');
    const full = generateDesigns(wasm, input, buildEnvelope(wasm, input))
      .designs.map((design) => designTotals(wasm, input, design))
      .find(({ gfa }) => Math.abs(gfa - 10000) < 0.01);
    expect(full?.byUse.office).toBeCloseTo(7120, 2);
    expect(full?.parkingRequired).toBe(119);
    expect(full?.parkingAllocated).toBe(120);
  });

  it.each([
    [R1, 9310],
    [L1, 9500],
  ] as const)('A3/A6: G2 approaches the soi capacity', (ring, minimum) => {
    const input = plot(ring, 6, 'condo');
    const g2 = generateDesigns(wasm, input, buildEnvelope(wasm, input)).designs.find(({ id }) => id === 'G2');
    expect(g2).toBeDefined();
    const { gfa } = designTotals(wasm, input, g2!);
    expect(gfa).toBeGreaterThanOrEqual(minimum);
    expect(gfa).toBeLessThan(10000);
  });

  it('catches added floor, moved setback wall, missing parking and excess roof height separately', () => {
    const input = plot(R1, 30, 'condo');
    const generated = generateDesigns(wasm, input, buildEnvelope(wasm, input));
    const concept = generated.designs.find(({ id }) => id === 'G1')!;
    expect(concept, JSON.stringify(generated.issues)).toBeDefined();
    const items = (candidate: Design) => checkDesign(wasm, input, candidate).items;
    const first = concept.floors.find(({ use }) => use === 'residential')!;
    const roof = Math.max(...concept.floors.map(({ z1 }) => z1));
    const withExtra = {
      ...concept,
      floors: [...concept.floors, { ...first, level: 100, z0: roof, z1: roof + 3.2 }],
    };
    expect(items(withExtra).find(({ id }) => id === 'far')?.result).toBe('fail');
    const moved: Design = structuredClone(concept);
    const firstFloor = moved.floors.find(({ z0 }) => z0 === 0)!;
    firstFloor.polygon = [
      [
        [6, 5],
        [20, 5],
        [20, 8],
        [6, 8],
      ],
    ];
    expect(items(moved).find(({ id }) => id === 'road-setback')?.result).toBe('fail');
    const missing: Design = structuredClone(concept);
    const parking = missing.floors.find(({ use }) => use === 'parking')!;
    const area = designTotals(wasm, input, missing).floorAreas[missing.floors.indexOf(parking)];
    const s = Math.sqrt((area - 24) / area);
    const [x, y] = parking.polygon[0][0];
    parking.polygon = parking.polygon.map((ring) =>
      ring.map(([px, py]) => [x + (px - x) * s, y + (py - y) * s]),
    );
    expect(items(missing).find(({ id }) => id === 'parking')?.result).toBe('fail');
    const soi = plot(R1, 6, 'condo');
    const low = structuredClone(
      generateDesigns(wasm, soi, buildEnvelope(wasm, soi)).designs.find(({ id }) => id === 'G2')!,
    );
    low.floors.at(-1)!.z1 = 23.5;
    expect(checkDesign(wasm, soi, low).items.find(({ id }) => id === 'regime')?.result).toBe('fail');
  });

  it('keeps the name and reason of every concept it does not show (D-044)', () => {
    const rect = (w: number, d: number): Vec2[] => [
      [0, 0],
      [w, 0],
      [w, d],
      [0, d],
    ];
    // 28 × 60 m on a 30 m road: both towers fail the independent B16 front open-space check.
    const failing = plot(rect(28, 60), 30, 'condo');
    const failed = generateDesigns(wasm, failing, buildEnvelope(wasm, failing));
    expect(failed.designs.map(({ id }) => id)).toEqual(['G2', 'G4']);
    const tower = failed.issues.find(({ id }) => id === 'G1')!;
    expect(tower.name).toBe('Tower on podium');
    expect(tower.reason).toMatch(/^fails Continuous front open space \(0\.00 m against ≥ [\d.]+ m continuous/);
    expect(tower.reason).not.toMatch(/ m m\b|wide m\)/);
    // 50 × 30 m: the basement tower does not fit the envelope at all.
    const shallow = plot(rect(50, 30), 30, 'condo');
    const infeasible = generateDesigns(wasm, shallow, buildEnvelope(wasm, shallow)).issues;
    expect(infeasible).toEqual([
      {
        id: 'G3',
        name: 'Tower with basement parking',
        reason: 'the available envelope cannot fit the concept’s footprint and programme',
      },
    ]);
  });

  it('A7 switches to the minimum plane when the narrower frontage length exceeds 60 m', () => {
    const input = plot(R1, 30, 'condo', true);
    const generated = generateDesigns(wasm, input, buildEnvelope(wasm, input));
    const concept = generated.designs.find(({ id }) => id === 'G1')!;
    expect(concept, JSON.stringify(generated.issues)).toBeDefined();
    expect(checkDesign(wasm, input, concept).items.find(({ id }) => id === 'corner-length')?.result).toBe(
      'pass',
    );
    const mutant = structuredClone(concept);
    mutant.floors.at(-1)!.polygon = [
      [
        [6, 6],
        [15, 6],
        [15, 67],
        [6, 67],
      ],
    ];
    const review = checkDesign(wasm, input, mutant);
    expect(review.heightPlan.case).toBe('minimum');
    expect(review.items.find(({ id }) => id === 'corner-length')?.result).toBe('fail');
    expect(review.items.find(({ id }) => id === 'height-plane')?.result).toBe('fail');
  });
});
