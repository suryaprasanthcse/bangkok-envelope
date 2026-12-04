import { rowWidthProblem } from './assumptions';
import {
  dot,
  GEOMETRY_EPSILON,
  lineSegments,
  openRing,
  pointInPolygon,
  pointSegmentDistance,
  ringSegments,
  samePoint,
  segmentDistance,
  segmentLength,
  signedArea,
  unitDirection,
  type Segment,
} from '../geo/polygon';
import type { Vec2 } from '../geo/projection';
import { stationRadius, type FrontageRoad } from '../rules/helpers';
import type { EdgeTag, Platform, PlotInput, Road, SiteContext } from './types';

export interface PlotEdge extends Segment {
  tag: EdgeTag;
  inward: Vec2;
}

export interface FrontageSegment extends Segment {
  inward: Vec2;
}

export interface Frontage extends FrontageRoad {
  road: Road;
  oldEdges: PlotEdge[];
  rowEdges: FrontageSegment[];
  longestSide: number;
}

export function plotEdges(input: PlotInput): PlotEdge[] {
  const ring = openRing(input.ring);
  if (ring.length < 3 || ring.length > 40 || ring.some((p) => !p.every(Number.isFinite))) {
    throw new Error('Use a plot with 3 to 40 finite vertices');
  }
  if (ring.length !== input.edges.length) throw new Error('Each plot edge needs one tag');
  const area = signedArea(ring);
  if (Math.abs(area) <= GEOMETRY_EPSILON) throw new Error('The plot must enclose an area');
  const direction = Math.sign(area);
  const segments = ringSegments(ring);
  return segments.map((segment, i) => {
    if (segmentLength(segment) <= GEOMETRY_EPSILON) throw new Error('Plot vertices must be distinct');
    for (let j = i + 2; j < segments.length; j++) {
      if (i === 0 && j === segments.length - 1) continue;
      if (segmentDistance(segment, segments[j]) <= GEOMETRY_EPSILON) {
        throw new Error('Plot edges must not intersect');
      }
    }
    const [x, y] = unitDirection(segment);
    const tag = input.edges[i];
    return { ...segment, tag, inward: [-y * direction, x * direction] };
  });
}

export function frontages(roads: Road[], edges: PlotEdge[]): Frontage[] {
  const byId = new Map(roads.map((road) => [road.id, road]));
  const grouped = new Map<string, PlotEdge[]>();
  for (const edge of edges) {
    if (edge.tag.kind !== 'road') continue;
    const { roadId } = edge.tag;
    const group = grouped.get(roadId);
    if (group) group.push(edge);
    else grouped.set(roadId, [edge]);
  }
  return [...grouped].map(([id, oldEdges]) => {
    const road = byId.get(id);
    if (!road) throw new Error(`No road data for edge tagged ${id}`);
    const w = road.rowWidth;
    const problem = rowWidthProblem(road.name, w);
    if (problem || w === null) throw new Error(problem ?? `Enter a ROW width for ${road.name}`);
    const planned = road.plannedRowLine && lineSegments(road.plannedRowLine);
    const rowEdges = planned?.length
      ? planned.map((segment) => {
          const closest = oldEdges.reduce((best, edge) =>
            segmentDistance(segment, edge) < segmentDistance(segment, best) ? edge : best,
          );
          const [x, y] = unitDirection(segment);
          const normal: Vec2 = [-y, x];
          const inward: Vec2 = dot(normal, closest.inward) >= 0 ? normal : [y, -x];
          return { ...segment, inward };
        })
      : oldEdges;
    const lengths = rowEdges.map(segmentLength);
    let longestSide = 0;
    let straightRun = 0;
    for (let i = 0; i < rowEdges.length; i++) {
      const current = rowEdges[i];
      const previous = rowEdges.at(i - 1)!;
      const continuous =
        i > 0 &&
        samePoint(current.a, previous.b) &&
        dot(current.inward, previous.inward) >= 1 - GEOMETRY_EPSILON;
      straightRun = continuous ? straightRun + lengths[i] : lengths[i];
      longestSide = Math.max(longestSide, straightRun);
    }
    return {
      road,
      oldEdges,
      rowEdges,
      w,
      frontage: lengths.reduce((total, length) => total + length, 0),
      longestSide,
      continuesThrough: road.continuesThrough,
    };
  });
}

function platformDistance(footprint: Vec2[], edges: PlotEdge[], platform: Platform): number {
  if (platform.kind === 'point') {
    if (pointInPolygon(platform.location, [footprint])) return 0;
    return Math.min(...edges.map((edge) => pointSegmentDistance(platform.location, edge)));
  }
  if (platform.kind === 'polygon' && pointInPolygon(footprint[0], platform.rings)) return 0;
  const points = platform.kind === 'line' ? platform.line : platform.rings.flat();
  if (points.some((point) => pointInPolygon(point, [footprint]))) return 0;
  const segments =
    platform.kind === 'line' ? lineSegments(platform.line) : platform.rings.flatMap(ringSegments);
  let distance = Infinity;
  for (const segment of segments) {
    for (const edge of edges) distance = Math.min(distance, segmentDistance(segment, edge));
  }
  return distance;
}

export function nearOperatingStation(edges: PlotEdge[], site: SiteContext): boolean {
  const footprint = edges.map(({ a }) => a);
  return (site.stations ?? []).some((station) => {
    if (!station.operating) return false;
    const platforms: Platform[] = station.platforms?.length
      ? station.platforms
      : [{ kind: 'point', location: station.location }];
    return platforms.some((platform) => platformDistance(footprint, edges, platform) <= stationRadius());
  });
}
