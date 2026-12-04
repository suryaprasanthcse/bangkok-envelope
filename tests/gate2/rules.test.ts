// G2: rules pack and compiler (PLAN P2). Fixtures from PLAN Appendix A, A1 (tables) and A2/A3/A5/A6 (two shapes).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { compilePack, PACK_FILE, ROOT } from '../../scripts/rules/compile.ts';
import { findQuote } from '../../scripts/rules/quotes.ts';
import { Pack } from '../../scripts/rules/schema.ts';
import {
  farBonusRain,
  isLargeForParking,
  officeAllowed,
  officeCap,
  openSpaceReq,
  pack,
  parkingProvided,
  parkingReq,
  regimeAllowed,
  ringSetback,
  roadSetback,
  rule,
  sideSetback,
} from '../../src/rules/helpers';

const result = compilePack();

describe('G2.1 schema', () => {
  it('the YAML passes the zod schema', () => {
    const parsed = Pack.safeParse(parse(readFileSync(join(ROOT, PACK_FILE), 'utf8')));
    expect(parsed.success ? [] : parsed.error.issues).toEqual([]);
  });
  it('the compiler reports no errors', () => {
    expect(result.errors).toEqual([]);
  });
  it('covers every rule in RESEARCH §3 (Z1–Z12, B1–B17), special areas, EIA flags and the parking module', () => {
    const ids = pack.order;
    for (let i = 1; i <= 12; i++) expect(ids).toContain(`Z${i}`);
    for (let i = 1; i <= 17; i++) expect(ids).toContain(`B${i}`);
    for (const id of ['SA1', 'SA2', 'SA3', 'SA4', 'EIA1', 'EIA2', 'P1']) expect(ids).toContain(id);
  });
});

describe('G2.2 quote check', () => {
  it('every quoted citation was found, with the page recorded', () => {
    for (const id of pack.order) {
      for (const c of pack.rules[id].citations) {
        if (c.quoteTh) expect(c.foundPage, `${id} ${c.clause}`).toBeGreaterThan(0);
      }
    }
    for (const c of pack.pack.legalBasis) expect(c.foundPage).toBeGreaterThan(0);
  });
  it('rejects a quote that is not in the source, and a quote on the wrong page', () => {
    // (7 : 1 would be found: it is ย.9's FAR on page 35.)
    expect(findQuote(ROOT, 'S1', 'มีอัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดินไม่เกิน 99 : 1')).toBeNull();
    expect(findQuote(ROOT, 'S1', 'มีอัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดินไม่เกิน 6 : 1', 32)).toBe(32);
    expect(findQuote(ROOT, 'S1', 'ให้วัดระยะจากแนวเขตชานชาลาสถานีรถไฟฟ้าขนส่งมวลชน', 32)).toBeNull();
  });
  it('ignores whitespace differences only', () => {
    expect(findQuote(ROOT, 'S1', 'ให้วัดระยะจาก แนวเขต\nชานชาลาสถานีรถไฟฟ้าขนส่งมวลชน')).toBe(73);
  });
  it('a missing quote and an invented quote are compile errors', () => {
    const bad = compilePack(ROOT, 'tests/gate2/fixtures/bad-quotes.yaml');
    expect(bad.errors.join('\n')).toMatch(/Z1: citation to S1 .* needs a quoteTh/);
    expect(bad.errors.join('\n')).toMatch(/Z2: quote not found/);
  });
  it('status I without a decision is a schema error', () => {
    const bad = compilePack(ROOT, 'tests/gate2/fixtures/bad-status.yaml');
    expect(bad.errors.join('\n')).toMatch(/Z3: status I needs a decision ID/);
  });
});

describe('G2.3 status I or A needs a decision, and the decision exists', () => {
  const decisions = readFileSync(join(ROOT, 'DECISIONS.md'), 'utf8');
  for (const id of pack.order) {
    const r = pack.rules[id];
    it(`${id} (${r.status})`, () => {
      if (r.status !== 'V') expect(r.decision).toMatch(/^D-\d{3}$/);
      if (r.decision) expect(decisions).toContain(`**${r.decision} ·`);
    });
  }
});

describe('G2.4 GIS cross-check (ย.8 FAR 6, OSR 5 %)', () => {
  const zones = join(ROOT, 'public', 'data', 'zones.geojson');
  it.skipIf(!existsSync(zones))(
    'YAML matches public/data/zones.geojson for ย.8-18 (required from P3)',
    () => {
      const fc = JSON.parse(readFileSync(zones, 'utf8')) as {
        features: { properties: Record<string, unknown> }[];
      };
      const y818 = fc.features.find((f) =>
        String(f.properties.code ?? f.properties.LU_CODE ?? '').includes('ย.8-18'),
      );
      expect(y818).toBeDefined();
      expect(Number(y818!.properties.far ?? y818!.properties.FAR)).toBe(rule('Z1').params.far);
      expect(Number(y818!.properties.osr ?? y818!.properties.OSR) / 100).toBeCloseTo(
        rule('Z2').params.osr,
        6,
      );
    },
  );
});

describe('compiler output', () => {
  it('is deterministic', () => {
    const again = compilePack();
    expect(again.json).toBe(result.json);
    expect(again.typesTs).toBe(result.typesTs);
  });
  it('the committed src/rules/compiled.json and types.ts are up to date', () => {
    const json = readFileSync(join(ROOT, 'src', 'rules', 'compiled.json'), 'utf8').replace(/\r\n/g, '\n');
    const types = readFileSync(join(ROOT, 'src', 'rules', 'types.ts'), 'utf8').replace(/\r\n/g, '\n');
    expect(json).toBe(result.json);
    expect(types).toBe(result.typesTs);
  });
});

// ---- G2.5 table tests, PLAN Appendix A, A1 ------------------------------------------------------------------

describe('A1.1 road setback from the plot frontage edge', () => {
  const table: [number, number, number, number][] = [
    // W, light, strict, hr
    [4, 1.0, 4.0, 6.0],
    [6, 0, 3.0, 6.0],
    [8, 0, 2.0, 6.0],
    [10, 0, 1.0, 6.0],
    [12, 0, 1.2, 6.0],
    [20, 0, 2.0, 6.0],
    [30, 0, 2.0, 6.0],
  ];
  for (const [w, light, strict, hr] of table) {
    it(`W = ${w} m → ${light} / ${strict} / ${hr}`, () => {
      expect(roadSetback(w, 'light')).toBeCloseTo(light, 9);
      expect(roadSetback(w, 'strict')).toBeCloseTo(strict, 9);
      expect(roadSetback(w, 'hr')).toBeCloseTo(hr, 9);
    });
  }
  it('ring (BKK ข้อ 55): 1 m up to 15 m, 2 m above', () => {
    expect(ringSetback(15)).toBe(1);
    expect(ringSetback(15.01)).toBe(2);
  });
  it('side and rear (B4): 2 m (LR9), 3 m (LR23), 6 m (HR)', () => {
    expect(sideSetback('LR9')).toBe(2);
    expect(sideSetback('LR23')).toBe(3);
    expect(sideSetback('HR')).toBe(6);
  });
});

describe('A1.2 office cap', () => {
  const cases: [number, number, boolean, boolean, number][] = [
    [6, 40, false, true, 1000],
    [6, 40, true, true, 10000],
    [12, 40, false, true, 2000],
    [12, 10, false, true, 1000],
    [16, 40, false, true, 5000],
    [30, 40, false, true, 10000],
    [30, 20, false, true, 5000],
    [30, 14, false, true, 2000],
    [30, 40, false, false, 1000],
  ];
  for (const [w, frontage, nearStation, continuesThrough, cap] of cases) {
    it(`(${w}, ${frontage}, ${nearStation ? 'T' : 'F'}, ${continuesThrough ? 'T' : 'F'}) → ${cap}`, () => {
      expect(officeCap({ w, frontage, nearStation, continuesThrough })).toBe(cap);
    });
  }
  it('10,001 m² is banned anywhere', () => {
    expect(officeAllowed(10001, { w: 30, frontage: 40, nearStation: true, continuesThrough: true })).toBe(
      false,
    );
    expect(officeAllowed(10000, { w: 30, frontage: 40, nearStation: false, continuesThrough: true })).toBe(
      true,
    );
  });
});

describe('A1.3 open space required (D-004)', () => {
  it('condo (12,000; 2,000; 1,064) → 600', () => {
    expect(openSpaceReq({ type: 'condo', gfa: 12000, plotArea: 2000, largestFloor: 1064 })).toBeCloseTo(
      600,
      6,
    );
  });
  it('condo (9,999.99; 2,700; 1,890) → 810', () => {
    expect(openSpaceReq({ type: 'condo', gfa: 9999.99, plotArea: 2700, largestFloor: 1890 })).toBeCloseTo(
      810,
      6,
    );
  });
  it('office (1,000; 2,000; 1,000) → 200 (10 % of plot binds)', () => {
    expect(openSpaceReq({ type: 'office', gfa: 1000, plotArea: 2000, largestFloor: 1000 })).toBeCloseTo(
      200,
      6,
    );
  });
  it('office (10,000; 2,000; 1,500) → 500', () => {
    expect(openSpaceReq({ type: 'office', gfa: 10000, plotArea: 2000, largestFloor: 1500 })).toBeCloseTo(
      500,
      6,
    );
  });
});

describe('A1.4 parking (D-011)', () => {
  it('condo, total 12,000, all units < 60 m² → 100', () => {
    expect(parkingReq({ type: 'condo', totalArea: 12000, unitsGe60: 0, isLarge: true })).toBe(100);
  });
  it('office, office area 7,120 → 119 (⌈118.67⌉)', () => {
    expect(parkingReq({ type: 'office', officeArea: 7120, totalArea: 7120, isLarge: false })).toBe(119);
  });
  it('office, total 10,000: the large-building rule gives 84, so the office rule (119) governs', () => {
    expect(parkingReq({ type: 'office', officeArea: 0, totalArea: 10000, isLarge: true })).toBe(84);
    expect(parkingReq({ type: 'office', officeArea: 7120, totalArea: 10000, isLarge: true })).toBe(119);
  });
  it('2,880 m² of parking provides 120 spaces at 24 m² each (A2b)', () => {
    expect(parkingProvided(2880)).toBe(120);
  });
  it('large building for parking (Reg 7)', () => {
    expect(isLargeForParking({ height: 20, totalArea: 1001, largestFloor: 500 })).toBe(true);
    expect(isLargeForParking({ height: 9, totalArea: 1900, largestFloor: 1000 })).toBe(false);
    expect(isLargeForParking({ height: 9, totalArea: 2001, largestFloor: 1000 })).toBe(true);
  });
});

describe('A1.5 rainwater bonus (D-009), plot 2,000 m²', () => {
  const cases: [number, number][] = [
    [40, 6.3],
    [80, 6.6],
    [160, 7.2],
    [200, 7.2],
  ];
  for (const [v, far] of cases)
    it(`V = ${v} m³ → FAR ${far}`, () => expect(farBonusRain(2000, v)).toBeCloseTo(far, 9));
  it('below 1 m³ per 50 m² → no bonus', () => expect(farBonusRain(2000, 39)).toBe(6));
});

describe('regimes (B8)', () => {
  it('HR on a 30 m road with 40 m of frontage is allowed', () => {
    expect(regimeAllowed('HR', [{ w: 30, frontage: 40, continuesThrough: true }]).allowed).toBe(true);
  });
  it('HR on a 6 m soi is not allowed: "needs a road ≥ 10 m" (A3)', () => {
    expect(regimeAllowed('HR', [{ w: 6, frontage: 40, continuesThrough: true }])).toEqual({
      allowed: false,
      reason: 'needs a road ≥ 10 m',
    });
  });
  it('low-rise is always allowed', () => {
    expect(regimeAllowed('LR23', [{ w: 6, frontage: 40, continuesThrough: true }]).allowed).toBe(true);
  });
});

// ---- G2.6 two-shape check: R1 and L1 at their gfaMax -----------------------------------------------------------

describe('G2.6 two shapes at gfaMax (A2, A3, A5, A6)', () => {
  // gfaMax and largest floors from PLAN Appendix A. Low-rise gfaMax is just under 10,000 m² (9,999.99).
  it('A2 R1 on 30 m, condo, gfaMax 12,000: open space 600, coverage 1,400, parking 100', () => {
    const os = openSpaceReq({ type: 'condo', gfa: 12000, plotArea: 2000, largestFloor: 1064 });
    expect(os).toBeCloseTo(600, 6);
    expect(2000 - os).toBeCloseTo(1400, 6);
    expect(parkingReq({ type: 'condo', totalArea: 12000, isLarge: true })).toBe(100);
  });
  it('A2b R1 on 30 m, office, gfaMax 10,000: open space 500, coverage 1,500', () => {
    const os = openSpaceReq({ type: 'office', gfa: 10000, plotArea: 2000, largestFloor: 1064 });
    expect(os).toBeCloseTo(500, 6);
    expect(2000 - os).toBeCloseTo(1500, 6);
    expect(officeCap({ w: 30, frontage: 40, nearStation: false, continuesThrough: true })).toBe(10000);
  });
  it('A3 R1 on 6 m, condo, gfaMax 9,999.99: open space 600, coverage 1,400; office cap 1,000', () => {
    const os = openSpaceReq({ type: 'condo', gfa: 9999.99, plotArea: 2000, largestFloor: 1400 });
    expect(os).toBeCloseTo(600, 6);
    expect(2000 - os).toBeCloseTo(1400, 6);
    // Hand calculation (not a listed fixture): ⌈9,999.99 / 120⌉ = ⌈83.33⌉ = 84.
    expect(parkingReq({ type: 'condo', totalArea: 9999.99, isLarge: true })).toBe(84);
    expect(officeCap({ w: 6, frontage: 40, nearStation: false, continuesThrough: true })).toBe(1000);
  });
  it('A5 L1 on 30 m, condo, gfaMax 16,200: open space 810, coverage 1,890, parking 135', () => {
    const os = openSpaceReq({ type: 'condo', gfa: 16200, plotArea: 2700, largestFloor: 1411.73 });
    expect(os).toBeCloseTo(810, 6);
    expect(2700 - os).toBeCloseTo(1890, 6);
    expect(parkingReq({ type: 'condo', totalArea: 16200, isLarge: true })).toBe(135);
  });
  it('A6 L1 on 6 m, condo, gfaMax 9,999.99: open space 810, coverage 1,890', () => {
    const os = openSpaceReq({ type: 'condo', gfa: 9999.99, plotArea: 2700, largestFloor: 1890 });
    expect(os).toBeCloseTo(810, 6);
    expect(2700 - os).toBeCloseTo(1890, 6);
    expect(parkingReq({ type: 'condo', totalArea: 9999.99, isLarge: true })).toBe(84);
  });
});
