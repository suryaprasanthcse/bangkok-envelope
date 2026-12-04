import { beforeAll, describe, expect, it } from 'vitest';
import { checkPublicWay } from '../../src/check/public-way';
import type { AccessStrip, Floor } from '../../src/designs/types';
import type { PlotInput, Polygon } from '../../src/engine/types';
import { loadManifold, type ManifoldToplevel } from '../../src/geo/manifold';

let wasm: ManifoldToplevel;
beforeAll(async () => {
  wasm = await loadManifold();
});

const rect = (x0: number, y0: number, x1: number, y1: number): Polygon => [
  [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ],
];
const site: PlotInput = {
  ring: rect(0, 0, 80, 80)[0],
  edges: [{ kind: 'road', roadId: 'A' }, { kind: 'private' }, { kind: 'private' }, { kind: 'private' }],
  roads: [{ id: 'A', name: 'Road A', rowWidth: 30, continuesThrough: true, l2Listed: false }],
  type: 'office',
};
const footprint = rect(20, 30, 30, 70);
const frontAndSide: Polygon = [
  [
    [8, 18],
    [30, 18],
    [30, 30],
    [20, 30],
    [20, 70],
    [8, 70],
  ],
];
const access: AccessStrip = { roadId: 'A', start: [25, 0], end: [25, 19], width: 6 };
const aboveGround = (count: number, shape = footprint): Floor[] =>
  Array.from({ length: count }, (_, i) => ({
    level: i,
    z0: i * 4,
    z1: (i + 1) * 4,
    use: 'office',
    polygon: shape,
  }));

describe('B16 public-way geometry', () => {
  it('uses the residential exemption for three storeys and checks the fallback for four', () => {
    const input: PlotInput = { ...site, type: 'condo' };
    expect(checkPublicWay(wasm, input, aboveGround(3), footprint).frontage.value).toBe(
      'residential exemption',
    );
    expect(checkPublicWay(wasm, input, aboveGround(4), footprint).openSpace).toMatchObject({
      result: 'not checked',
      reason: expect.any(String),
    });
  });

  it('accepts a primary road-facing wall longer than one eighth within 20 m', () => {
    const wall = rect(20, 20, 45, 35);
    const check = checkPublicWay(wasm, site, aboveGround(4, wall), wall);
    expect(check.frontage).toMatchObject({ result: 'pass', value: 'on a public way' });
    expect(check.openSpace).toBeUndefined();
    const oneEighth = rect(20, 20, 30, 50);
    expect(checkPublicWay(wasm, site, aboveGround(4, oneEighth), oneEighth).frontage.value).toBe(
      'uses fallback',
    );
  });

  it('counts an adjoining side, while a front run shorter than one sixth fails', () => {
    const floors = aboveGround(4);
    const frontOnly = checkPublicWay(wasm, site, floors, footprint, rect(20, 18, 30, 30), access);
    expect(frontOnly.openSpace?.result).toBe('fail');
    const adjacent = checkPublicWay(wasm, site, floors, footprint, frontAndSide, access);
    expect(adjacent.openSpace?.result).toBe('pass');
    expect(adjacent.access?.result).toBe('pass');
    const partialSide: Polygon = [
      [
        [8, 18],
        [30, 18],
        [30, 30],
        [20, 30],
        [20, 38],
        [8, 38],
      ],
    ];
    expect(checkPublicWay(wasm, site, floors, footprint, partialSide, access).openSpace?.value).toBeCloseTo(
      18,
    );
    const separated: Polygon = [...rect(20, 18, 30, 30), ...rect(8, 31, 20, 70)];
    expect(checkPublicWay(wasm, site, floors, footprint, separated, access).openSpace?.result).toBe('fail');
  });

  it('requires connection and the full access width, and reports missing geometry honestly', () => {
    const floors = aboveGround(4);
    for (const invalid of [
      { ...access, width: 5.9 },
      { ...access, start: [25, 1] as [number, number] },
      { ...access, end: [25, 17] as [number, number] },
    ]) {
      expect(checkPublicWay(wasm, site, floors, footprint, frontAndSide, invalid).access?.result).toBe(
        'fail',
      );
    }
    expect(checkPublicWay(wasm, site, floors, footprint, frontAndSide).access).toMatchObject({
      result: 'not checked',
      reason: expect.any(String),
    });
  });

  it('measures five metres of clear height where the access strip goes under a floor', () => {
    const cover: Floor = { level: 0, z0: 5, z1: 8, use: 'office', polygon: rect(20, 6, 30, 12) };
    const floors = aboveGround(4);
    expect(
      checkPublicWay(wasm, site, [...floors, cover], footprint, frontAndSide, access).access?.result,
    ).toBe('pass');
    expect(
      checkPublicWay(wasm, site, [...floors, { ...cover, z0: 4.99 }], footprint, frontAndSide, access).access
        ?.result,
    ).toBe('fail');
  });
});
