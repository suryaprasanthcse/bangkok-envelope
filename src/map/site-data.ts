import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { EdgeTag, PlotInput, Polygon, Road, SiteContext } from '../engine/types';
import { L1, R1 } from '../geo/fixtures';
import {
  lineSegments,
  pointSegmentDistance,
  ringSegments,
  segmentDistance,
  type Segment,
} from '../geo/polygon';
import { toLocal, type Vec2 } from '../geo/projection';
import { pack, rule } from '../rules/helpers';

type Properties = Record<string, unknown>;
type Collection = FeatureCollection<Geometry, Properties>;
const DATA_PATH = `${import.meta.env.BASE_URL}data/`;
const EDGE_MATCH_TOLERANCE = 3; // BLUEPRINT §1, metres
const STATION_PLATFORM_MATCH = 75; // D-037, metres

interface DefaultPlot extends Omit<PlotInput, 'type'> {
  zone: string;
}

interface LocalRoad {
  road: Road;
  segments: Segment[];
}

export interface SiteData {
  buildings: Collection;
  roads: Collection;
  water: Collection;
  stations: Collection;
  zones: Collection;
  specialAreas: Collection;
  initial: PlotInput;
  context: SiteContext;
  localRoads: LocalRoad[];
  waterEdges: { segments: Segment[]; widthClass: 'ge10' | null }[];
  attribution: { sources: { name: string; licence: string; url: string; layers: string[] }[] };
}

async function read<T>(path: string): Promise<T> {
  const response = await fetch(DATA_PATH + path);
  if (!response.ok) throw new Error(`Could not read local data file ${path}`);
  return (await response.json()) as T;
}

function vector(position: number[]): Vec2 {
  return [position[0], position[1]];
}

export function localPolygons(geometry: Geometry): Polygon[] {
  const coordinates =
    geometry.type === 'MultiPolygon'
      ? geometry.coordinates
      : geometry.type === 'Polygon'
        ? [geometry.coordinates]
        : [];
  return coordinates.map((polygon) => polygon.map((ring) => ring.map((point) => toLocal(vector(point)))));
}

function localSegments(geometry: Geometry): Segment[] {
  if (geometry.type === 'LineString')
    return lineSegments(geometry.coordinates.map((p) => toLocal(vector(p))));
  if (geometry.type === 'MultiLineString') {
    return geometry.coordinates.flatMap((line) => lineSegments(line.map((p) => toLocal(vector(p)))));
  }
  return localPolygons(geometry).flatMap((polygon) => polygon.flatMap(ringSegments));
}

function buildContext(
  stations: Collection,
  specialAreas: Collection,
  planned: Collection,
  zones: Collection,
): SiteContext {
  const operating = stations.features.filter(({ properties }) => properties.operating === true);
  const platforms = operating.flatMap(({ geometry, properties }) =>
    geometry.type === 'LineString'
      ? [
          {
            name: properties.name,
            network: properties.network,
            line: geometry.coordinates.map((p) => toLocal(vector(p))),
          },
        ]
      : [],
  );
  const nodes = operating.flatMap(({ geometry, properties }) =>
    geometry.type === 'Point'
      ? [
          {
            location: toLocal(vector(geometry.coordinates)),
            name: properties.name,
            network: properties.network,
          },
        ]
      : [],
  );
  const platformRows = platforms.map(({ line }) => ({
    operating: true,
    location: line[0],
    platforms: [{ kind: 'line' as const, line }],
  }));
  const nodeRows = nodes
    .filter(
      ({ location, network, name }) =>
        !platforms.some((platform) => {
          if (platform.network && network && platform.network !== network) return false;
          if (platform.name && name && platform.name !== name) return false;
          return lineSegments(platform.line).some(
            (segment) => pointSegmentDistance(location, segment) <= STATION_PLATFORM_MATCH,
          );
        }),
    )
    .map(({ location }) => ({ operating: true, location }));
  const taksin = specialAreas.features.find(({ properties }) => properties.kind === 'taksin')?.properties
    .center;
  const bands = rule('SA2').params.bands;
  return {
    zones: zones.features.flatMap(({ geometry, properties }) =>
      properties.zone === pack.pack.zone && geometry
        ? [{ code: String(properties.code), polygons: localPolygons(geometry) }]
        : [],
    ),
    warningAreas: specialAreas.features.flatMap(({ geometry, properties }, i) => {
      if (!geometry) return [];
      const name = String(properties.name ?? properties.code ?? '');
      const kind =
        properties.kind === 'riverside'
          ? 'riverside'
          : properties.kind === 'taksin'
            ? 'taksin'
            : properties.kind === 'warning'
              ? properties.code === '6.23'
                ? 'krung-thonburi'
                : 'unread'
              : null;
      if (!kind) return [];
      return [
        {
          id: String(i),
          name,
          kind,
          zone: typeof properties.zone === 'number' ? properties.zone : undefined,
          polygons: localPolygons(geometry),
        },
      ];
    }),
    stations: [...platformRows, ...nodeRows],
    riversideBands: specialAreas.features.flatMap(({ geometry, properties }) => {
      if (properties.kind !== 'riverside-band' || !geometry) return [];
      const index = bands.findIndex(({ from, to }) => properties.band === `riverside-${from}-${to}`);
      return index < 0 ? [] : localPolygons(geometry).map((polygon) => ({ index, polygon }));
    }),
    ...(Array.isArray(taksin) && taksin.length >= 2 ? { taksinCenter: toLocal(vector(taksin)) } : {}),
    plannedRightsOfWay: planned.features.flatMap(({ geometry }) => (geometry ? localPolygons(geometry) : [])),
  };
}

export async function loadSiteData(): Promise<SiteData> {
  const [
    buildings,
    roads,
    water,
    stations,
    zones,
    specialAreas,
    planned,
    planting,
    defaultPlot,
    attribution,
  ] = await Promise.all([
    read<Collection>('buildings.geojson'),
    read<Collection>('roads.geojson'),
    read<Collection>('water.geojson'),
    read<Collection>('stations.geojson'),
    read<Collection>('zones.geojson'),
    read<Collection>('special-areas.geojson'),
    read<Collection>('planned-roads.geojson'),
    read<Collection>('l2l3.geojson'),
    read<DefaultPlot>('default-plot.json'),
    read<SiteData['attribution']>('ATTRIBUTION.json'),
  ]);
  const l2 = planting.features
    .filter(({ properties }) => String(properties.type).startsWith('ล.2'))
    .flatMap(({ geometry }) => localSegments(geometry));
  const localRoads = roads.features.map(({ properties, geometry }) => {
    const segments = localSegments(geometry);
    const road: Road = {
      id: String(properties.id),
      name: String(properties.nameEn ?? properties.name ?? 'Unnamed road'),
      rowWidth: typeof properties.rowWidth === 'number' ? properties.rowWidth : null,
      continuesThrough: false,
      l2Listed: segments.some((segment) =>
        l2.some(
          (edge) =>
            pointSegmentDistance(segment.a, edge) <= EDGE_MATCH_TOLERANCE &&
            pointSegmentDistance(segment.b, edge) <= EDGE_MATCH_TOLERANCE,
        ),
      ),
    };
    return { segments, road };
  });
  return {
    buildings,
    roads,
    water,
    stations,
    zones,
    specialAreas,
    localRoads,
    context: buildContext(stations, specialAreas, planned, zones),
    attribution,
    initial: {
      ...defaultPlot,
      ring: defaultPlot.ring.map(toLocal),
      type: 'condo',
      roads: defaultPlot.roads.map((road) => ({ ...road, name: 'Charoen Nakhon Road' })),
    },
    waterEdges: water.features.map(({ geometry, properties }) => ({
      segments: localSegments(geometry),
      widthClass: properties.kind === 'riverbank' ? 'ge10' : null,
    })),
  };
}

export function detectEdge(data: SiteData, edge: Segment): { tag: EdgeTag; road?: Road } {
  const bank = data.waterEdges.find(
    ({ widthClass, segments }) =>
      widthClass && segments.some((segment) => segmentDistance(segment, edge) <= 0.01),
  );
  if (bank?.widthClass) return { tag: { kind: 'water', widthClass: bank.widthClass } };
  let min = EDGE_MATCH_TOLERANCE;
  let match: Road | undefined;
  for (const { road, segments } of data.localRoads) {
    for (const segment of segments) {
      const distance = Math.max(pointSegmentDistance(edge.a, segment), pointSegmentDistance(edge.b, segment));
      if (distance <= min) {
        min = distance;
        match = road;
      }
    }
  }
  return match ? { tag: { kind: 'road', roadId: match.id }, road: match } : { tag: { kind: 'private' } };
}

export function fixturePlot(initial: PlotInput, name: 'R1' | 'L1', width = 30): PlotInput {
  const [x, y] = initial.ring[0];
  const ring: Vec2[] = (name === 'R1' ? R1 : L1).map(([dx, dy]) => [x + dx, y + dy]);
  return {
    ring,
    edges: ring.map((_, i) => (i ? { kind: 'private' } : { kind: 'road', roadId: 'fixture-road' })),
    roads: [
      { id: 'fixture-road', name: 'Fixture Road', rowWidth: width, l2Listed: false, continuesThrough: true },
    ],
    type: 'condo',
  };
}

export function buildingsNear(collection: Collection, lonLat: Vec2): Collection {
  const [x, y] = lonLat;
  const radius = 0.008; // About 800 m at the demo site (BLUEPRINT §8).
  const near = (feature: Feature<Geometry, Properties>) => {
    if (!feature.geometry) return false;
    const geometry = feature.geometry;
    const first =
      geometry.type === 'Polygon'
        ? geometry.coordinates[0][0]
        : geometry.type === 'MultiPolygon'
          ? geometry.coordinates[0][0][0]
          : null;
    return first && Math.hypot(first[0] - x, first[1] - y) <= radius;
  };
  return { type: 'FeatureCollection', features: collection.features.filter(near) };
}
