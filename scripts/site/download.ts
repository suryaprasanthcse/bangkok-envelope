// Raw site-data download (BLUEPRINT §9). Every request goes through fetchCached (1 req/s, cached, generic UA).
// Returns parsed JSON; build.ts turns it into public/data/*.
import { fetchCached } from './http.ts';

/** Context box (BLUEPRINT §9): ย.8-18 plus context. */
export const BOX = { south: 13.705, west: 100.49, north: 13.74, east: 100.525 } as const;
/** Wider box for the Taksin Monument node (Wongwian Yai sits just west of BOX). */
export const MONUMENT_BOX = { south: 13.715, west: 100.475, north: 13.735, east: 100.5 } as const;

const OVERPASS = 'https://overpass-api.de/api/interpreter';
const BMA = 'https://cpudgiapp.bangkok.go.th/arcgis/rest/services';

export interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  geometry?: ({ lat: number; lon: number } | null)[];
  members?: { type: string; ref: number; role: string; geometry?: { lat: number; lon: number }[] }[];
}

export async function overpass(): Promise<OsmElement[]> {
  const b = `${BOX.south},${BOX.west},${BOX.north},${BOX.east}`;
  const m = `${MONUMENT_BOX.south},${MONUMENT_BOX.west},${MONUMENT_BOX.north},${MONUMENT_BOX.east}`;
  const q = `[out:json][timeout:180];
(
  way["building"](${b});
  relation["building"]["type"="multipolygon"](${b});
  way["highway"](${b});
  way["natural"="water"](${b});
  relation["natural"="water"](${b});
  way["waterway"="riverbank"](${b});
  relation["waterway"="riverbank"](${b});
  node["railway"="station"](${b});
  node["public_transport"="station"](${b});
  way["railway"="platform"](${b});
  way["public_transport"="platform"](${b});
  node["historic"="monument"](${m});
  node["historic"="memorial"](${m});
);
out geom(${b}) tags;`;
  const text = await fetchCached(OVERPASS, 'data=' + encodeURIComponent(q));
  const main = (JSON.parse(text) as { elements: OsmElement[] }).elements;
  // The main query's "tags" mode drops relation members, so water relations (the Chao Phraya) come separately
  // with their member geometry clipped to the box.
  const rq = `[out:json][timeout:120];
(
  relation["natural"="water"](${b});
  relation["waterway"="riverbank"](${b});
);
out geom(${b});`;
  const rel = (
    JSON.parse(await fetchCached(OVERPASS, 'data=' + encodeURIComponent(rq))) as { elements: OsmElement[] }
  ).elements;
  const byId = new Map(rel.map((e) => [e.id, e]));
  return main.map((e) => (e.type === 'relation' && byId.has(e.id) ? byId.get(e.id)! : e));
}

export interface GeoJsonFeature {
  type: 'Feature';
  geometry: { type: string; coordinates: unknown } | null;
  properties: Record<string, unknown>;
}

/** Envelope query against one ArcGIS layer, paged by resultOffset, output as GeoJSON in EPSG:4326. */
export async function arcgisLayer(path: string): Promise<GeoJsonFeature[]> {
  const out: GeoJsonFeature[] = [];
  const env = `${BOX.west},${BOX.south},${BOX.east},${BOX.north}`;
  for (let offset = 0; ; offset += 1000) {
    const params = new URLSearchParams({
      where: '1=1',
      geometry: env,
      geometryType: 'esriGeometryEnvelope',
      inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects',
      outFields: '*',
      outSR: '4326',
      returnGeometry: 'true',
      resultOffset: String(offset),
      resultRecordCount: '1000',
      f: 'geojson',
    });
    const text = await fetchCached(`${BMA}/${path}/query?${params}`);
    const fc = JSON.parse(text) as {
      features?: GeoJsonFeature[];
      error?: unknown;
      exceededTransferLimit?: boolean;
      properties?: { exceededTransferLimit?: boolean };
    };
    if (fc.error) throw new Error(`${path}: ${JSON.stringify(fc.error)}`);
    const feats = fc.features ?? [];
    out.push(...feats);
    const more = fc.exceededTransferLimit || fc.properties?.exceededTransferLimit;
    if (!more || feats.length === 0) break;
  }
  return out;
}

export const BMA_LAYERS = {
  zones: 'GI_Platform/BMAGI_Planing/MapServer/1',
  ordinances: 'GI_Platform/BMAGI_Planing/MapServer/2',
  plannedLines: 'GI_Platform/BMAGI_Planing/MapServer/4',
  plannedAreas: 'GI_Platform/BMAGI_Planing/MapServer/5',
  openSpaceLines: 'GI_Platform/BMAGI_Planing/MapServer/8',
  roads0: 'ROAD/ROAD_BMA/FeatureServer/0',
  roads1: 'ROAD/ROAD_BMA/FeatureServer/1',
  roads2: 'ROAD/ROAD_BMA/FeatureServer/2',
} as const;
