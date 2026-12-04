// P8 follow-up: checklist status honesty and per-edge setback measurement.
import { beforeAll, describe, expect, it } from 'vitest';
import { checkDesign } from '../../src/check/check-design';
import { item, statusStrength, weakestStatus, type CheckItem } from '../../src/check/result';
import { generateDesigns } from '../../src/designs/generate';
import type { Design } from '../../src/designs/types';
import { buildEnvelope } from '../../src/engine/envelope';
import type { PlotInput } from '../../src/engine/types';
import { L1, R1 } from '../../src/geo/fixtures';
import { loadManifold, type ManifoldToplevel } from '../../src/geo/manifold';
import type { Vec2 } from '../../src/geo/projection';
import { rule } from '../../src/rules/helpers';

let wasm: ManifoldToplevel;
beforeAll(async () => {
  wasm = await loadManifold();
});

function plot(ring: Vec2[], width: number, type: PlotInput['type'], cornerWidth?: number): PlotInput {
  return {
    ring,
    edges: ring.map((_, i) =>
      i === 0
        ? { kind: 'road', roadId: 'A' }
        : cornerWidth !== undefined && i === ring.length - 1
          ? { kind: 'road', roadId: 'B' }
          : { kind: 'private' },
    ),
    roads: [
      { id: 'A', name: 'Road A', rowWidth: width, continuesThrough: true, l2Listed: false },
      ...(cornerWidth !== undefined
        ? [{ id: 'B', name: 'Road B', rowWidth: cornerWidth, continuesThrough: true, l2Listed: false }]
        : []),
    ],
    type,
  };
}

const fixtures = [
  { name: 'A2', ring: R1, width: 30 },
  { name: 'A3', ring: R1, width: 6 },
  { name: 'A5', ring: L1, width: 30 },
  { name: 'A6', ring: L1, width: 6 },
  { name: 'A7', ring: R1, width: 30, corner: 8 },
];

function checklists(): { name: string; items: CheckItem[] }[] {
  return fixtures.flatMap(({ name, ring, width, corner }) =>
    (['condo', 'office'] as const).flatMap((type) => {
      const input = plot(ring, width, type, corner);
      const designs = generateDesigns(wasm, input, buildEnvelope(wasm, input)).designs;
      return designs.map((design) => ({
        name: `${name} ${type} ${design.id}`,
        items: checkDesign(wasm, input, design).items,
      }));
    }),
  );
}

describe('checklist status is never stronger than the weakest rule it uses', () => {
  it('weakestStatus orders V > I > A', () => {
    expect(weakestStatus(['V', 'V'])).toBe('V');
    expect(weakestStatus(['V', 'I'])).toBe('I');
    expect(weakestStatus(['I', 'A', 'V'])).toBe('A');
    expect(item('x', ['Z1'], 'x', true, 1, 1).status).toBe('V');
    expect(item('x', ['Z1', 'B13'], 'x', true, 1, 1).status).toBe('I');
    expect(item('x', ['Z1', 'B13', 'B4'], 'x', true, 1, 1).status).toBe('A');
  });

  it('holds for every checklist line of every concept on every fixture', () => {
    const all = checklists();
    expect(all.length).toBeGreaterThanOrEqual(20);
    for (const { name, items } of all) {
      for (const row of items) {
        const weakestUsed = Math.min(...row.ruleIds.map((id) => statusStrength(rule(id).status)));
        expect(statusStrength(row.status), `${name} · ${row.id}`).toBeLessThanOrEqual(weakestUsed);
        expect(row.ruleIds[0]).toBe(row.ruleId);
        expect(row.basis.map(({ ruleId }) => ruleId)).toEqual(row.ruleIds);
      }
    }
  });

  it('checks that depend on an inferred or assumed rule show that weaker status', () => {
    const { items } = checklists().find(({ name }) => name.startsWith('A2 condo'))!;
    const byId = (id: string) => items.find((row) => row.id === id)!;
    // Total floor area counts parking floors only under B13 (inferred).
    expect(byId('far').ruleIds).toContain('B13');
    expect(byId('far').status).toBe('I');
    // Open space is the maximum of Z2 and B10 (assumed, D-004); parking uses the D-011 module (assumed).
    expect(byId('open-space').status).toBe('A');
    expect(byId('parking').status).toBe('A');
    // Openings assumed on every side (D-032).
    expect(byId('side-setback').status).toBe('A');
    expect(byId('height-plane').status).toBe('I');
    for (const id of ['high-rise-far', 'high-rise-road', 'regime']) {
      const row = items.find((r) => r.id === id);
      if (row) expect(row.ruleIds, id).toContain('B13');
    }
    const office = checklists().find(({ name }) => name.startsWith('A2 office'))!.items;
    expect(office.find((row) => row.id === 'office-tier')!.status).toBe('I'); // Z7 frontage reading (D-014)
  });
});

describe('setbacks are measured per edge, not as one global minimum', () => {
  it('each setback line lists every edge with its own side and requirement', () => {
    const input = plot(R1, 30, 'condo');
    const design = generateDesigns(wasm, input, buildEnvelope(wasm, input)).designs[0];
    const { items } = checkDesign(wasm, input, design);
    const road = items.find((row) => row.id === 'road-setback')!;
    const side = items.find((row) => row.id === 'side-setback')!;
    expect(road.edges!.map(({ edge, side: s }) => [edge, s])).toEqual([[1, 'road']]);
    expect(side.edges!.map(({ edge, side: s }) => [edge, s])).toEqual([
      [2, 'side'],
      [3, 'rear'],
      [4, 'side'],
    ]);
    expect(road.reason).toMatch(/Governing: Edge 1 \(road side\)/);
    expect(side.reason).toMatch(/Governing: Edge [234] \((side|rear)\)/);
  });

  it('a building 2.5 m from a 6 m road fails on that edge even though another road edge needs only 2 m', () => {
    // Corner of R1: road A (30 m) on edge 1 needs 2 m (LR23); road B (6 m) on edge 4 needs 6 − 3 = 3 m.
    const input = plot(R1, 30, 'condo', 6);
    const designs = generateDesigns(wasm, input, buildEnvelope(wasm, input)).designs;
    const low = designs.find((d) => d.regime === 'LR23')!;
    expect(low).toBeDefined();
    const before = checkDesign(wasm, input, low).items.find((row) => row.id === 'road-setback')!;
    expect(before.result).toBe('pass');
    const minX = Math.min(...low.floors.flatMap((f) => f.polygon.flat().map(([x]) => x)));
    const dx = 2.5 - minX;
    const shifted: Design = {
      ...low,
      floors: low.floors.map((f) => ({
        ...f,
        polygon: f.polygon.map((ringPts) => ringPts.map(([x, y]) => [x + dx, y] as Vec2)),
      })),
    };
    const after = checkDesign(wasm, input, shifted).items.find((row) => row.id === 'road-setback')!;
    const edge1 = after.edges!.find(({ edge }) => edge === 1)!;
    const edge4 = after.edges!.find(({ edge }) => edge === 4)!;
    expect(edge1.required).toBeCloseTo(2, 6);
    expect(edge1.pass).toBe(true);
    expect(edge4.required).toBeCloseTo(3, 6);
    expect(edge4.measured).toBeCloseTo(2.5, 2);
    expect(edge4.pass).toBe(false);
    // A global minimum (smallest distance 2.5 m against the smallest requirement 2 m) would have passed.
    expect(Math.min(...after.edges!.map((e) => e.measured)) + 0.05).toBeGreaterThanOrEqual(
      Math.min(...after.edges!.map((e) => e.required)),
    );
    expect(after.result).toBe('fail');
    expect(after.value).toBeCloseTo(2.5, 2);
    expect(after.limit).toBeCloseTo(3, 6);
    expect(after.reason).toMatch(/Governing: Edge 4 \(road side\)/);
  });
});
