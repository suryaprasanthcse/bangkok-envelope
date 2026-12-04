// G3: site data (PLAN P3). Reads only the committed files in public/data.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import type { CrossSection } from 'manifold-3d';
import { distPointLine, geoToLocalRings, mf, openRing, signedArea, toCS } from '../../scripts/site/geom.ts';
import { L1, R1 } from '../../src/geo/fixtures';
import { toLocal, toLonLat, type Vec2 } from '../../src/geo/projection';

const DATA = join(process.cwd(), 'public', 'data');
type Feat = { geometry: { type: string; coordinates: unknown } | null; properties: Record<string, unknown> };
const load = (name: string): Feat[] =>
  (JSON.parse(readFileSync(join(DATA, name), 'utf8')) as { features: Feat[] }).features;

const buildings = load('buildings.geojson');
const roads = load('roads.geojson');
const zones = load('zones.geojson');
const special = load('special-areas.geojson');
const stations = load('stations.geojson');
const water = load('water.geojson');
const plot = JSON.parse(readFileSync(join(DATA, 'default-plot.json'), 'utf8')) as {
  ring: [number, number][];
  edges: { kind: string; roadId?: string }[];
  roads: { id: string; rowWidth: number; nameEn: string }[];
};
const plotLocal: Vec2[] = plot.ring.map((p) => toLocal(p));
const y818 = zones.find((f) => f.properties.code === 'ย.8-18');

let plotCS: CrossSection;
let zoneCS: CrossSection;
beforeAll(async () => {
  const { CrossSection: CS } = await mf();
  plotCS = new CS([plotLocal]);
  zoneCS = await toCS(geoToLocalRings(y818!.geometry!));
});

describe('G3.1 buildings', () => {
  // Core box from RESEARCH §6 (where 2,778 buildings and 29 % tagged area were counted).
  const core = (f: Feat) => {
    const c = (
      f.geometry!.type === 'Polygon'
        ? (f.geometry!.coordinates as number[][][])[0][0]
        : (f.geometry!.coordinates as number[][][][])[0][0][0]
    ) as number[];
    return c[1] >= 13.712 && c[1] <= 13.735 && c[0] >= 100.495 && c[0] <= 100.515;
  };
  const inCore = buildings.filter(core);
  it('≥ 2,500 buildings in the core box', () => {
    expect(inCore.length).toBeGreaterThanOrEqual(2500);
  });
  it('every building has a height and an estimated flag; untagged ones are estimated per D-016', () => {
    for (const b of buildings) {
      expect(typeof b.properties.est).toBe('boolean');
      expect(Number(b.properties.h)).toBeGreaterThan(0);
      if (b.properties.est) expect([7, 14]).toContain(b.properties.h);
    }
  });
  it('tagged share of footprint area in the core box ≥ 25 %', () => {
    const total = inCore.reduce((s, f) => s + Number(f.properties.a), 0);
    const tagged = inCore.filter((f) => !f.properties.est).reduce((s, f) => s + Number(f.properties.a), 0);
    console.log(
      `core box: ${inCore.length} buildings, tagged share ${((100 * tagged) / total).toFixed(1)} %`,
    );
    expect(tagged / total).toBeGreaterThanOrEqual(0.25);
  });
});

describe('G3.2 road widths from BMA', () => {
  const widths = (thai: string) =>
    new Set(roads.filter((f) => f.properties.name === thai).map((f) => f.properties.rowWidth));
  it('Charoen Nakhon has rowWidth 30', () => expect([...widths('ถนนเจริญนคร')]).toEqual([30]));
  it('Lat Ya has 28', () => expect(widths('ถนนลาดหญ้า').has(28)).toBe(true));
  it('Krung Thonburi has 28', () => expect(widths('ถนนกรุงธนบุรี').has(28)).toBe(true));
  it('unmatched roads have rowWidth null (the UI asks), never a guess', () => {
    for (const f of roads) {
      if (f.properties.rowWidth === null) expect(f.properties.widthSource).toBeNull();
      else expect(f.properties.widthSource).toBe('bma');
    }
  });
});

describe('G3.3 zone and default plot (D-017)', () => {
  it('ย.8-18 is present with FAR 6 / OSR 5', () => {
    expect(y818).toBeDefined();
    expect(y818!.properties.far).toBe(6);
    expect(y818!.properties.osr).toBe(5);
  });
  it('the default plot lies inside ย.8-18', () => {
    expect(plotCS.intersect(zoneCS).area()).toBeCloseTo(plotCS.area(), 3);
  });
  it('is 1,800–2,400 m²', () => {
    const a = Math.abs(signedArea(plotLocal));
    expect(a).toBeGreaterThanOrEqual(1800);
    expect(a).toBeLessThanOrEqual(2400);
  });
  it('is ≥ 100 m from the riverside strip', async () => {
    const strip = special.filter((f) => f.properties.kind === 'riverside' && f.geometry);
    expect(strip.length).toBeGreaterThan(0);
    for (const f of strip) {
      const near = (await toCS(geoToLocalRings(f.geometry!))).offset(99.9, 'Round', 2, 64);
      expect(near.intersect(plotCS).area()).toBeLessThan(1e-6);
    }
  });
  it('is outside every special area (warnings and Taksin circles)', async () => {
    for (const f of special.filter(
      (x) => (x.properties.kind === 'warning' || x.properties.kind === 'taksin') && x.geometry,
    )) {
      expect((await toCS(geoToLocalRings(f.geometry!))).intersect(plotCS).area()).toBeLessThan(1e-6);
    }
  });
  it('fronts Charoen Nakhon: its road edge is the ROW edge, 15 ± 3 m from the centreline', () => {
    expect(plot.edges[0]).toEqual({ kind: 'road', roadId: 'charoen-nakhon' });
    expect(plot.roads[0].rowWidth).toBe(30);
    const cn = roads
      .filter((f) => f.properties.name === 'ถนนเจริญนคร')
      .map((f) => (f.geometry!.coordinates as number[][]).map((c) => toLocal([c[0], c[1]])));
    const mid: Vec2 = [(plotLocal[0][0] + plotLocal[1][0]) / 2, (plotLocal[0][1] + plotLocal[1][1]) / 2];
    const d = Math.min(...cn.map((l) => distPointLine(mid, l)));
    expect(Math.abs(d - 15)).toBeLessThanOrEqual(3);
  });
});

describe('G3.4 riverside strip covers the ย.8-18 river frontage', () => {
  it('a point 20 m inland from the west bank at lat 13.724 is inside the strip', async () => {
    const y = toLocal([100.51, 13.724])[1];
    const xs: number[] = [];
    for (const f of water.filter((x) => x.properties.kind === 'riverbank')) {
      const pts = (f.geometry!.coordinates as number[][]).map((c) => toLocal([c[0], c[1]]));
      for (let i = 0; i + 1 < pts.length; i++) {
        const [a, b] = [pts[i], pts[i + 1]];
        if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1])
          xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
    }
    expect(xs.length).toBeGreaterThanOrEqual(2);
    const westBank = Math.min(...xs);
    const { CrossSection: CS } = await mf();
    const probe = new CS([
      [
        [westBank - 20.1, y - 0.1],
        [westBank - 19.9, y - 0.1],
        [westBank - 19.9, y + 0.1],
        [westBank - 20.1, y + 0.1],
      ],
    ]);
    const strips = special.filter((f) => f.properties.kind === 'riverside' && f.geometry);
    let hit = 0;
    for (const f of strips) hit += (await toCS(geoToLocalRings(f.geometry!))).intersect(probe).area();
    expect(hit).toBeGreaterThan(0.03);
  });
  it('the provisional bands are present (D-007)', () => {
    const bands = special.filter((f) => f.properties.kind === 'riverside-band').map((f) => f.properties.band);
    expect(bands).toEqual(['riverside-0-3', 'riverside-3-15', 'riverside-15-45']);
  });
});

describe('G3.5 Taksin circles', () => {
  it('both zones are present and neither intersects ย.8-18 (RESEARCH §3.4 inference)', async () => {
    const t = special.filter((f) => f.properties.kind === 'taksin');
    expect(t.map((f) => f.properties.zone)).toEqual([1, 2]);
    for (const f of t) expect((await toCS(geoToLocalRings(f.geometry!))).intersect(zoneCS).area()).toBe(0);
  });
});

describe('G3.6 stations', () => {
  for (const name of ['Krung Thon Buri', 'Charoen Nakhon', 'Khlong San']) {
    it(`${name} is present and operating`, () => {
      const s = stations.filter((f) => f.properties.kind === 'station' && f.properties.nameEn === name);
      expect(s.length).toBeGreaterThan(0);
      expect(s.some((f) => f.properties.operating === true)).toBe(true);
      expect(s.every((f) => f.properties.underConstruction === false)).toBe(true);
    });
  }
  it('stations under construction are never counted as operating (D-013)', () => {
    for (const f of stations) if (f.properties.underConstruction) expect(f.properties.operating).toBe(false);
  });
});

describe('G3.7 two shapes at the default-plot origin', () => {
  const origin = plot.ring[0];
  const o = toLocal(origin);
  for (const [name, shape, area] of [
    ['R1', R1, 2000],
    ['L1', L1, 2700],
  ] as const) {
    it(`${name} keeps ${area.toFixed(2)} m² ± 0.01 % through lon/lat and back`, () => {
      const lonlat = shape.map(([x, y]) => toLonLat([o[0] + x, o[1] + y]));
      const back = lonlat.map((p) => toLocal(p));
      expect(Math.abs(Math.abs(signedArea(openRing(back))) - area) / area).toBeLessThan(1e-4);
    });
  }
});

describe('data budget and attribution', () => {
  it('public/data is under 3 MB gzipped', () => {
    const total = readdirSync(DATA).reduce(
      (s, f) => s + gzipSync(readFileSync(join(DATA, f)), { level: 9 }).length,
      0,
    );
    console.log(`public/data gzipped: ${(total / 1e6).toFixed(2)} MB`);
    expect(total).toBeLessThan(3e6);
  });
  it('ATTRIBUTION.json names OSM (ODbL) and BMA', () => {
    const a = readFileSync(join(DATA, 'ATTRIBUTION.json'), 'utf8');
    expect(a).toContain('ODbL');
    expect(a).toContain('สำนักผังเมือง');
  });
});
