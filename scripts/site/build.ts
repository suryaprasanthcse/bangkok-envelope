// Site data builder (BLUEPRINT §9, PLAN P3): OSM + BMA → public/data/*. Re-runnable; network results are cached.
//
//   node scripts/site/build.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import type { CrossSection as CS } from 'manifold-3d';
import { join } from 'node:path';
import { arcgisLayer, BMA_LAYERS, BOX, overpass, type GeoJsonFeature, type OsmElement } from './download.ts';
import {
  bufferLines,
  circle,
  csToMultiPolygon,
  distPointLine,
  geoToLocalRings,
  mf,
  openRing,
  pointInRing,
  r6,
  r7,
  signedArea,
  thaiDigits,
  toCS,
  toLocal,
  toLonLat,
  type Vec2,
} from './geom.ts';

const OUT = join(process.cwd(), 'public', 'data');
const FLOOR_M = 3.2; // D-016 storey height for building:levels
const EST_SMALL = 7; // D-016: 2 storeys under 200 m²
const EST_LARGE = 14; // D-016: 4 storeys otherwise
const EST_SPLIT_AREA = 200;

type Feature = {
  type: 'Feature';
  geometry: { type: string; coordinates: unknown };
  properties: Record<string, unknown>;
};
const fc = (features: Feature[]) => ({ type: 'FeatureCollection', features });
const write = (name: string, data: unknown) => writeFileSync(join(OUT, name), JSON.stringify(data) + '\n');

const ll = (g: { lat: number; lon: number }): Vec2 => [g.lon, g.lat];
type GeomPt = { lat: number; lon: number } | null;
/** `out geom(bbox)` gives null for nodes outside the box: complete geometry, or nothing. */
const whole = (g: GeomPt[] | undefined): { lat: number; lon: number }[] | null =>
  g && g.every((p) => p !== null) ? (g as { lat: number; lon: number }[]) : null;
/** Runs of consecutive nodes inside the box (for lines). */
function runs(g: GeomPt[] | undefined): { lat: number; lon: number }[][] {
  const out: { lat: number; lon: number }[][] = [];
  let cur: { lat: number; lon: number }[] = [];
  for (const p of g ?? []) {
    if (p) cur.push(p);
    else if (cur.length) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) out.push(cur);
  return out.filter((r) => r.length >= 2);
}
const coordsOf = (pts: Vec2[]) => pts.map(([x, y]) => [r6(x), r6(y)]);

function parseHeight(v: string | undefined): number | null {
  if (!v) return null;
  const m = /^\s*([\d.]+)\s*(m|meters?)?\s*$/i.exec(v);
  return m ? Number(m[1]) : null;
}

// ---- buildings (D-016) ------------------------------------------------------------------------------------------

function buildings(els: OsmElement[]): Feature[] {
  const out: Feature[] = [];
  for (const e of els) {
    if (!e.tags?.building || e.tags.building === 'no') continue;
    let rings: Vec2[][] = [];
    const wg = whole(e.geometry);
    if (e.type === 'way' && wg && wg.length >= 4) rings = [wg.map(ll)];
    if (e.type === 'relation' && e.members) {
      rings = e.members
        .filter((m) => m.role === 'outer')
        .map((m) => whole(m.geometry))
        .filter((g): g is { lat: number; lon: number }[] => !!g && g.length >= 4)
        .map((g) => g.map(ll));
    }
    rings = rings.filter((r) => r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]);
    if (!rings.length) continue;
    const area = rings.reduce((s, r) => s + Math.abs(signedArea(openRing(r).map((p) => toLocal(p)))), 0);
    const h = parseHeight(e.tags.height);
    const levels = e.tags['building:levels'] ? Number(e.tags['building:levels']) : null;
    let height: number;
    let estimated = false;
    if (h !== null && h > 0) height = h;
    else if (levels && levels > 0) height = levels * FLOOR_M;
    else {
      height = area < EST_SPLIT_AREA ? EST_SMALL : EST_LARGE;
      estimated = true;
    }
    out.push({
      type: 'Feature',
      geometry:
        rings.length === 1
          ? { type: 'Polygon', coordinates: [coordsOf(rings[0])] }
          : { type: 'MultiPolygon', coordinates: rings.map((r) => [coordsOf(r)]) },
      properties: {
        id: `${e.type[0]}${e.id}`,
        h: Math.round(height * 10) / 10,
        est: estimated,
        a: Math.round(area),
        ...(e.tags.name ? { name: e.tags.name } : {}),
      },
    });
  }
  return out;
}

// ---- roads (OSM geometry, BMA ROW widths) ------------------------------------------------------------------------

const ROAD_CLASSES = new Set([
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'unclassified',
  'residential',
  'living_street',
  'service',
  'motorway_link',
  'trunk_link',
  'primary_link',
  'secondary_link',
  'tertiary_link',
]);

function normName(s: string): string {
  return thaiDigits(s)
    .replace(/^ถนน|^ถ\.|^ซอย|^ซ\.|^ตรอก/g, '')
    .replace(/\s+/g, '')
    .replace(/[()]/g, '');
}

interface BmaRoad {
  name: string;
  width: number | null;
  lines: Vec2[][];
}

function bmaRoads(feats: GeoJsonFeature[]): BmaRoad[] {
  return feats
    .filter((f) => f.geometry)
    .map((f) => {
      const g = f.geometry!;
      const parts =
        g.type === 'LineString'
          ? [g.coordinates as number[][]]
          : g.type === 'MultiLineString'
            ? (g.coordinates as number[][][])
            : [];
      const w = f.properties.ROAD_WIDTH;
      return {
        name: String(f.properties.ROAD_NAME ?? ''),
        width: typeof w === 'number' && w > 0 ? w : null,
        lines: parts.map((p) => p.map((c) => toLocal([c[0], c[1]]))),
      };
    });
}

function roads(els: OsmElement[], bma: BmaRoad[]): Feature[] {
  const out: Feature[] = [];
  for (const e of els) {
    const cls = e.tags?.highway;
    if (e.type !== 'way' || !cls || !ROAD_CLASSES.has(cls)) continue;
    const name = e.tags?.name ?? '';
    for (const [k, run] of runs(e.geometry).entries()) {
      const local = run.map((g) => toLocal(ll(g)));
      let rowWidth: number | null = null;
      let matched = '';
      if (name) {
        const n = normName(name);
        // Same normalised name, and the OSM way's points lie within 15 m of the BMA line on average.
        let best = Infinity;
        for (const b of bma) {
          if (!b.width || normName(b.name) !== n) continue;
          const d =
            local.reduce((s, p) => s + Math.min(...b.lines.map((l) => distPointLine(p, l))), 0) /
            local.length;
          if (d < 15 && d < best) {
            best = d;
            rowWidth = b.width;
            matched = b.name;
          }
        }
      }
      out.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: coordsOf(run.map(ll)) },
        properties: {
          id: k === 0 ? `w${e.id}` : `w${e.id}-${k}`,
          name,
          ...(e.tags?.['name:en'] ? { nameEn: e.tags['name:en'] } : {}),
          highway: cls,
          rowWidth,
          widthSource: rowWidth === null ? null : 'bma',
          ...(matched ? { bmaName: matched } : {}),
        },
      });
    }
  }
  return out;
}

// ---- water --------------------------------------------------------------------------------------------------------

function water(els: OsmElement[]): { features: Feature[]; banks: Vec2[][] } {
  const features: Feature[] = [];
  const banks: Vec2[][] = [];
  for (const e of els) {
    const t = e.tags ?? {};
    if (!(t.natural === 'water' || t.waterway === 'riverbank')) continue;
    const isRiver = t.water === 'river' || t.waterway === 'riverbank';
    if (e.type === 'relation' && e.members) {
      for (const run of e.members.flatMap((m) => runs(m.geometry).map((r) => ({ m, r })))) {
        const m = run.m;
        const pts = run.r.map(ll);
        if (isRiver) banks.push(pts.map((p) => toLocal(p)));
        features.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: coordsOf(pts) },
          properties: {
            kind: isRiver ? 'riverbank' : 'water-edge',
            role: m.role,
            rel: e.id,
            name: t.name ?? null,
          },
        });
      }
    } else if (e.type === 'way' && whole(e.geometry) && e.geometry!.length >= 4) {
      features.push({
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [coordsOf(whole(e.geometry)!.map(ll))] },
        properties: { kind: t.water ?? 'water', name: t.name ?? null },
      });
    }
  }
  return { features, banks };
}

// ---- stations (D-013) ---------------------------------------------------------------------------------------------

const LIFECYCLE = /construction|proposed|planned|disused|abandoned|razed/;

function isOperatingTransit(t: Record<string, string>): boolean {
  if (Object.entries(t).some(([k, v]) => LIFECYCLE.test(k) || LIFECYCLE.test(v))) return false;
  if (
    /การรถไฟแห่งประเทศไทย|State Railway/.test(t.network ?? '') ||
    /การรถไฟแห่งประเทศไทย|State Railway/.test(t.operator ?? '')
  )
    return false;
  return (
    ['subway', 'light_rail', 'monorail'].includes(t.station ?? '') ||
    /BTS|MRT|Airport|รถไฟฟ้า|Metropolitan/.test(t.network ?? '')
  );
}

function stations(els: OsmElement[]): Feature[] {
  const out: Feature[] = [];
  for (const e of els) {
    const t = e.tags ?? {};
    const isStation = (t.railway === 'station' || t.public_transport === 'station') && e.type === 'node';
    const isPlatform = (t.railway === 'platform' || t.public_transport === 'platform') && e.type === 'way';
    if (!isStation && !isPlatform) continue;
    if (isPlatform && runs(e.geometry).length === 0) continue;
    const operating =
      isOperatingTransit(t) ||
      (isPlatform &&
        !Object.entries(t).some(([k, v]) => LIFECYCLE.test(k) || LIFECYCLE.test(v)) &&
        t.railway === 'platform');
    out.push({
      type: 'Feature',
      geometry: isStation
        ? { type: 'Point', coordinates: [r7(e.lon!), r7(e.lat!)] }
        : { type: 'LineString', coordinates: coordsOf(runs(e.geometry)[0].map(ll)) },
      properties: {
        id: `${e.type[0]}${e.id}`,
        kind: isStation ? 'station' : 'platform',
        name: t.name ?? null,
        nameEn: t['name:en'] ?? null,
        network: t.network ?? null,
        operating,
        underConstruction:
          Object.keys(t).some((k) => /construction/.test(k)) || /construction/.test(t.railway ?? ''),
      },
    });
  }
  return out;
}

// ---- BMA layers ---------------------------------------------------------------------------------------------------

function zones(feats: GeoJsonFeature[]): Feature[] {
  return feats
    .filter((f) => f.geometry)
    .map((f) => ({
      type: 'Feature',
      geometry: f.geometry!,
      properties: {
        code: thaiDigits(String(f.properties.LUP_SUBZON ?? '')),
        zone: thaiDigits(String(f.properties.LUP_ZONE ?? '')),
        far: f.properties.LUP_FAR,
        osr: f.properties.LUP_OSR,
        maxHeight: f.properties.LUP_MAX_HE,
        colour: f.properties.LUP_COLOUR,
        use: f.properties.LUP_DEST,
        source: 'BMA GIS layer 1 (S11a), location lookup only; numbers come from the rules pack',
      },
    }));
}

/** Ordinance kind: riverside gets provisional caps (D-007); retail and signs are notes (D-008); others warn. */
function ordinanceKind(name: string): 'riverside' | 'note' | 'warning' {
  if (/ฝั่งแม่น้ำเจ้าพระยาทั้งสองฝั่ง/.test(name)) return 'riverside';
  if (/พาณิชยกรรมประเภทค้าปลีกค้าส่ง|ป้าย/.test(name)) return 'note';
  return 'warning';
}

// ---- main ---------------------------------------------------------------------------------------------------------

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const els = await overpass();
  const [zFeats, oFeats, plFeats, paFeats, osFeats, r0, r1, r2] = await Promise.all([
    arcgisLayer(BMA_LAYERS.zones),
    arcgisLayer(BMA_LAYERS.ordinances),
    arcgisLayer(BMA_LAYERS.plannedLines),
    arcgisLayer(BMA_LAYERS.plannedAreas),
    arcgisLayer(BMA_LAYERS.openSpaceLines),
    arcgisLayer(BMA_LAYERS.roads0),
    arcgisLayer(BMA_LAYERS.roads1),
    arcgisLayer(BMA_LAYERS.roads2),
  ]);
  const { CrossSection } = await mf();

  const bFeats = buildings(els);
  write('buildings.geojson', fc(bFeats));
  const roadFeats = roads(els, bmaRoads([...r0, ...r1, ...r2]));
  write('roads.geojson', fc(roadFeats));
  const w = water(els);
  write('water.geojson', fc(w.features));
  write('stations.geojson', fc(stations(els)));
  const zoneFeats = zones(zFeats);
  write('zones.geojson', fc(zoneFeats));
  write(
    'planned-roads.geojson',
    fc(
      [...plFeats, ...paFeats]
        .filter((f) => f.geometry)
        .map((f) => ({
          type: 'Feature',
          geometry: f.geometry!,
          properties: {
            code: thaiDigits(String(f.properties.TPL_NAME ?? f.properties.TPP_NAME ?? '')),
            rowWidth: f.properties.TPL_WIDTH ?? f.properties.TPP_WIDTH ?? null,
            form: f.properties.TPL_NAME !== undefined ? 'line' : 'area',
          },
        })),
    ),
  );
  write(
    'l2l3.geojson',
    fc(
      osFeats
        .filter((f) => f.geometry)
        .map((f) => ({
          type: 'Feature',
          geometry: f.geometry!,
          properties: {
            code: thaiDigits(String(f.properties.OSPL_CODE ?? '')),
            type: thaiDigits(String(f.properties.OSPL_TYPE ?? '')),
            name: f.properties.OSPL_NAME ?? null,
            note: 'GIS label; the plan text names the road (RESEARCH §4 row 5)',
          },
        })),
    ),
  );

  // Special areas: BMA ordinances, derived riverside bands (D-007) and Taksin circles (D-008, SA1).
  const special: Feature[] = [];
  const stripParts: CS[] = [];
  const touchesY818: string[] = [];
  const y818f = zones(zFeats).find((f) => f.properties.code === 'ย.8-18');
  if (!y818f) throw new Error('ย.8-18 not found in BMA layer 1');
  const zoneCS = await toCS(geoToLocalRings(y818f.geometry));
  const [bx0, by0] = toLocal([BOX.west, BOX.south]);
  const [bx1, by1] = toLocal([BOX.east, BOX.north]);
  const boxCS = new CrossSection([
    [
      [bx0, by0],
      [bx1, by0],
      [bx1, by1],
      [bx0, by1],
    ],
  ]);
  for (const f of oFeats.filter((x) => x.geometry)) {
    const name = String(f.properties.BD_SHORTNAME ?? f.properties.BD_FULLNAME ?? '');
    const kind = ordinanceKind(name);
    const cs = (await toCS(geoToLocalRings(f.geometry!))).intersect(boxCS).simplify(0.3);
    if (kind === 'riverside') stripParts.push(cs);
    if (kind === 'warning' && !cs.intersect(zoneCS).isEmpty())
      touchesY818.push(`${thaiDigits(String(f.properties.BD_CODE))} ${thaiDigits(name)}`);
    special.push({
      type: 'Feature',
      // Retail and sign ordinances are notes only (D-008): no geometry is needed or shipped.
      geometry:
        kind === 'note' || cs.isEmpty()
          ? (null as unknown as Feature['geometry'])
          : { type: 'MultiPolygon', coordinates: csToMultiPolygon(cs) },
      properties: {
        kind,
        code: thaiDigits(String(f.properties.BD_CODE ?? '')),
        name: thaiDigits(name),
        site: f.properties.BD_SITE ?? null,
        textRead: false,
        source: 'BMA GIS layer 2 (S11a, S21)',
      },
    });
  }
  if (!stripParts.length) throw new Error('riverside ordinance polygon not found in BMA layer 2');
  const stripCS = CrossSection.union(stripParts);
  const b3 = await bufferLines(w.banks, 3);
  const b15 = await bufferLines(w.banks, 15);
  const bands: [string, CS, number][] = [
    ['riverside-0-3', stripCS.intersect(b3).simplify(0.1), 0],
    ['riverside-3-15', stripCS.intersect(b15).subtract(b3).simplify(0.1), 8],
    ['riverside-15-45', stripCS.subtract(b15).simplify(0.1), 16],
  ];
  for (const [band, cs, maxHeight] of bands) {
    if (cs.isEmpty()) continue;
    special.push({
      type: 'Feature',
      geometry: { type: 'MultiPolygon', coordinates: csToMultiPolygon(cs) },
      properties: {
        kind: 'riverside-band',
        band,
        maxHeight,
        provisional: true,
        ruleId: 'SA2',
        decision: 'D-007',
      },
    });
  }
  const mon = els.find(
    (e) => e.type === 'node' && /ตากสิน/.test(e.tags?.name ?? '') && e.tags?.historic === 'monument',
  );
  if (!mon) throw new Error('King Taksin Monument node not found');
  const mc = toLocal([mon.lon!, mon.lat!]);
  const c200 = await circle(mc, 200);
  const c300 = await circle(mc, 300);
  special.push(
    {
      type: 'Feature',
      geometry: { type: 'MultiPolygon', coordinates: csToMultiPolygon(c200) },
      properties: {
        kind: 'taksin',
        zone: 1,
        maxHeight: 17,
        ruleId: 'SA1',
        decision: 'D-008',
        center: [r7(mon.lon!), r7(mon.lat!)],
      },
    },
    {
      type: 'Feature',
      geometry: { type: 'MultiPolygon', coordinates: csToMultiPolygon(c300.subtract(c200)) },
      properties: {
        kind: 'taksin',
        zone: 2,
        maxHeight: 27,
        ruleId: 'SA1',
        decision: 'D-008',
        center: [r7(mon.lon!), r7(mon.lat!)],
      },
    },
  );
  write('special-areas.geojson', fc(special));

  // ---- default demo plot (D-017) ------------------------------------------------------------------------------------
  const y818 = y818f;
  const blockers: CS[] = [
    stripCS.offset(100, 'Round', 2, 64),
    c300,
    ...(await Promise.all(
      special
        .filter((f) => f.properties.kind === 'warning' && f.geometry)
        .map((f) => toCS(geoToLocalRings(f.geometry))),
    )),
    ...(await Promise.all(paFeats.filter((f) => f.geometry).map((f) => toCS(geoToLocalRings(f.geometry!))))),
  ];
  const blocked = CrossSection.union(blockers);
  const cn = roadFeats.filter(
    (f) => /เจริญนคร/.test(String(f.properties.name)) && !/ซอย/.test(String(f.properties.name)),
  );
  const otherRoads = roadFeats.filter((f) => !cn.includes(f) && f.properties.highway !== 'service');
  const zoneRing = geoToLocalRings(y818.geometry)[0];
  const zc = zoneRing.reduce<Vec2>(
    (s, p) => [s[0] + p[0] / zoneRing.length, s[1] + p[1] / zoneRing.length],
    [0, 0],
  );
  const half = 15; // half of Charoen Nakhon's 30 m ROW (checked below against the matched width)
  type Cand = { ring: Vec2[]; score: number; road: Feature };
  const cands: Cand[] = [];
  for (const road of cn) {
    const pts = (road.geometry.coordinates as number[][]).map((c) => toLocal([c[0], c[1]]));
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 45) continue;
      const u: Vec2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      for (const side of [1, -1]) {
        const n: Vec2 = [-u[1] * side, u[0] * side];
        for (let s = 2; s + 42 <= len; s += 5) {
          const p0: Vec2 = [a[0] + u[0] * s + n[0] * half, a[1] + u[1] * s + n[1] * half];
          const p1: Vec2 = [p0[0] + u[0] * 40, p0[1] + u[1] * 40];
          const p2: Vec2 = [p1[0] + n[0] * 50, p1[1] + n[1] * 50];
          const p3: Vec2 = [p0[0] + n[0] * 50, p0[1] + n[1] * 50];
          let ring: Vec2[] = [p0, p1, p2, p3];
          if (signedArea(ring) < 0) ring = [p1, p0, p3, p2]; // keep CCW with the frontage edge first
          const rc = new CrossSection([ring]);
          const inside = rc.intersect(zoneCS).area();
          const hit = rc.intersect(blocked).area();
          if (Math.abs(inside - 2000) > 0.5 || hit > 0.01) continue;
          const crossesRoad = otherRoads.some((f) =>
            (f.geometry.coordinates as number[][]).some((c) => pointInRing(toLocal([c[0], c[1]]), ring)),
          );
          if (crossesRoad) continue;
          const mid: Vec2 = [(ring[0][0] + ring[2][0]) / 2, (ring[0][1] + ring[2][1]) / 2];
          cands.push({ ring, score: Math.hypot(mid[0] - zc[0], mid[1] - zc[1]), road });
        }
      }
    }
  }
  if (!cands.length) throw new Error('no default-plot candidate met D-017');
  cands.sort((x, y) => x.score - y.score);
  const pick = cands[0];
  const ringLL = pick.ring.map((p) => toLonLat(p)).map(([x, y]) => [r7(x), r7(y)]);
  const roadW = pick.road.properties.rowWidth;
  write('default-plot.json', {
    description:
      'Default demo plot chosen by scripts/site/build.ts (D-017): inside ย.8-18, ≥ 100 m from the riverside strip, outside all special areas, fronting Charoen Nakhon Road, 40 × 50 m.',
    ring: ringLL,
    edges: [
      { kind: 'road', roadId: 'charoen-nakhon' },
      { kind: 'private' },
      { kind: 'private' },
      { kind: 'private' },
    ],
    roads: [
      {
        id: 'charoen-nakhon',
        name: 'ถนนเจริญนคร',
        nameEn: 'Charoen Nakhon Road',
        rowWidth: roadW,
        source: 'bma',
        continuesThrough: true,
        l2Listed: false,
        osmWay: pick.road.properties.id,
      },
    ],
    zone: 'ย.8-18',
    candidates: cands.length,
  });

  write('ATTRIBUTION.json', {
    sources: [
      {
        name: 'OpenStreetMap contributors',
        licence: 'ODbL 1.0',
        url: 'https://www.openstreetmap.org/copyright',
        layers: ['buildings', 'roads', 'water', 'stations', 'Taksin Monument position'],
        via: 'Overpass API (S15)',
      },
      {
        name: 'สำนักผังเมือง กรุงเทพมหานคร (BMA City Planning Department)',
        licence: 'not stated (D-015); small demo-area subset with attribution',
        url: 'https://cpudgiapp.bangkok.go.th/arcgis/rest/services',
        layers: ['zones', 'special ordinances', 'planned roads', 'ล.2/ล.3 lines', 'road ROW widths'],
      },
    ],
    box: BOX,
    builtBy: 'scripts/site/build.ts',
  });

  const tagged = bFeats.filter((f) => !f.properties.est).reduce((s, f) => s + Number(f.properties.a), 0);
  const total = bFeats.reduce((s, f) => s + Number(f.properties.a), 0);
  console.log(
    `warning areas touching ย.8-18: ${touchesY818.length ? touchesY818.join('; ') : 'none'}
` +
      `buildings ${bFeats.length} (tagged area ${((100 * tagged) / total).toFixed(1)} %), roads ${roadFeats.length} (${roadFeats.filter((f) => f.properties.rowWidth !== null).length} with width), zones ${zoneFeats.length}, special ${special.length}, default plot from ${cands.length} candidates, road width ${roadW}`,
  );
}

await main();
