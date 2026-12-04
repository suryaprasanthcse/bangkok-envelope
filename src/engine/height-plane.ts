import {
  dot,
  GEOMETRY_EPSILON,
  lineSegments,
  projectionSpan,
  samePoint,
  segmentDistance,
  unitDirection,
} from '../geo/polygon';
import type { Vec2 } from '../geo/projection';
import { rule } from '../rules/helpers';
import { frontages, plotEdges, type Frontage, type FrontageSegment, type PlotEdge } from './site';
import type { HeightPlan, HeightPlane, PlotInput, SiteContext } from './types';

function planes(roadId: string, w: number, frontage: FrontageSegment[]): HeightPlane[] {
  const { slope } = rule('B3').params;
  return frontage.map(({ a, inward }) => ({
    roadId,
    gradient: [slope * inward[0], slope * inward[1]],
    intercept: slope * (w - dot(inward, a)),
  }));
}

function atCorner(a: Frontage, b: Frontage): boolean {
  return a.oldEdges.some((left) =>
    b.oldEdges.some((right) => samePoint(left.a, right.b) || samePoint(left.b, right.a)),
  );
}

function facing(a: Frontage, b: Frontage, maxGap: number): boolean {
  return a.rowEdges.some((left) =>
    b.rowEdges.some((right) => {
      if (dot(left.inward, right.inward) >= 0) return false;
      const axis = unitDirection(left);
      const endpoints = [left.a, left.b, right.a, right.b];
      const overlap =
        projectionSpan(endpoints.slice(0, 2), axis) +
        projectionSpan(endpoints.slice(2), axis) -
        projectionSpan(endpoints, axis);
      return overlap > GEOMETRY_EPSILON && segmentDistance(left, right) <= maxGap;
    }),
  );
}

function wideRoadPlan(edges: PlotEdge[], site: SiteContext, front: Frontage[]): HeightPlan | undefined {
  const limits = rule('B3').params.wideRoad;
  const candidates = (site.wideRoads ?? [])
    .filter((road) => road.rowWidth >= limits.minWidth && road.accessWidth >= limits.minAccess)
    .sort((a, b) => b.rowWidth - a.rowWidth);
  for (const road of candidates) {
    const onPlot = front.find((f) => f.road.id === road.id);
    if (onPlot) return { case: 'wide', planes: planes(road.id, road.rowWidth, onPlot.rowEdges) };
    const segments = lineSegments(road.nearRowLine);
    const distance = Math.min(
      ...segments.flatMap((segment) => edges.map((edge) => segmentDistance(segment, edge))),
    );
    if (distance > limits.maxDistance) continue;
    const centroid: Vec2 = [0, 0];
    for (const { a } of edges) {
      centroid[0] += a[0] / edges.length;
      centroid[1] += a[1] / edges.length;
    }
    const oriented = segments.map((segment) => {
      const [x, y] = unitDirection(segment);
      const normal: Vec2 = [-y, x];
      const inward: Vec2 = dot(normal, centroid) >= dot(normal, segment.a) ? normal : [y, -x];
      return { ...segment, inward };
    });
    return { case: 'wide', planes: planes(road.id, road.rowWidth, oriented) };
  }
}

export function selectHeightPlan(
  edges: PlotEdge[],
  front: Frontage[],
  site: SiteContext,
  building?: readonly Vec2[],
): HeightPlan {
  const wide = wideRoadPlan(edges, site, front);
  if (front.length === 1) {
    const [road] = front;
    if (wide && wide.planes[0].roadId !== road.road.id) return wide;
    return { case: 'single', planes: planes(road.road.id, road.w, road.rowEdges) };
  }
  const minimum: HeightPlan = {
    case: front.length ? 'minimum' : 'none',
    planes: front.flatMap((road) => planes(road.road.id, road.w, road.rowEdges)),
  };
  if (front.length === 2 && front[0].w !== front[1].w) {
    const [wider, narrower] = [...front].sort((a, b) => b.w - a.w);
    const b3 = rule('B3').params;
    const corner = atCorner(wider, narrower);
    if (corner || facing(wider, narrower, b3.facingRoads.maxGap)) {
      const toMeasure = corner ? narrower : wider;
      const max = corner ? b3.corner.maxLengthAlongNarrower : b3.facingRoads.maxWidthAlongWider;
      const axes = toMeasure.rowEdges.map(unitDirection);
      if (building && axes.some((axis) => projectionSpan(building, axis) > max + GEOMETRY_EPSILON))
        return minimum;
      return {
        case: corner ? 'corner' : 'facing',
        planes: planes(wider.road.id, wider.w, wider.rowEdges),
        lengthCheck: { roadId: toMeasure.road.id, axes, max },
      };
    }
  }
  return wide ?? minimum;
}

export function heightPlan(input: PlotInput, site: SiteContext = {}, building?: readonly Vec2[]): HeightPlan {
  const edges = plotEdges(input);
  return selectHeightPlan(edges, frontages(input.roads, edges), site, building);
}

export function planeHeight(plane: HeightPlane, point: Vec2): number {
  return dot(plane.gradient, point) + plane.intercept;
}
