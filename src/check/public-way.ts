import type { CrossSection } from 'manifold-3d';
import { formatLength } from '../format';
import type { AccessStrip, Floor } from '../designs/types';
import { frontages, plotEdges, type Frontage, type FrontageSegment } from '../engine/site';
import type { PlotInput, Polygon } from '../engine/types';
import type { ManifoldToplevel } from '../geo/manifold';
import { frontageOverlap, parallelStrip, pointOffset, routeCrossing, sectionCovers } from '../geo/massing';
import {
  dot,
  GEOMETRY_EPSILON,
  pointSegmentDistance,
  ringSegments,
  samePoint,
  segmentLength,
  signedArea,
  subtract,
  unitDirection,
  type Segment,
} from '../geo/polygon';
import type { Vec2 } from '../geo/projection';
import { sectionRings, withGeometry } from '../geo/sections';
import { rule } from '../rules/helpers';
import { item, type CheckItem } from './result';

const LINE_TOLERANCE = 0.001;
const AREA_TOLERANCE = 0.001;

interface Wall extends Segment {
  out: Vec2;
}

function outerWalls(footprint: Polygon): Wall[][] {
  return footprint
    .filter((ring) => signedArea(ring) > 0)
    .map((ring) =>
      ringSegments(ring).map((edge) => {
        const [x, y] = unitDirection(edge);
        return { ...edge, out: [y, -x] };
      }),
    );
}

function faces(wall: Wall, road: FrontageSegment): boolean {
  return (
    dot(wall.out, road.inward) < -1 + GEOMETRY_EPSILON &&
    dot(subtract(wall.a, road.a), road.inward) >= -LINE_TOLERANCE &&
    frontageOverlap(wall, road) > LINE_TOLERANCE
  );
}

function boundaryLength(walls: Wall[][]): number {
  return walls.flat().reduce((sum, wall) => sum + segmentLength(wall), 0);
}

/** Longest connected run along a closed ring. */
function longestRun(walls: Wall[], lengths: number[], anchors: boolean[]): number {
  let total = 0;
  let longest = 0;
  let hasAnchor = false;
  const perimeter = walls.reduce((sum, wall) => sum + segmentLength(wall), 0);
  for (let i = 0; i < walls.length * 2; i++) {
    const index = i % walls.length;
    const length = lengths[index];
    if (length <= LINE_TOLERANCE) {
      total = 0;
      hasAnchor = false;
    } else {
      hasAnchor ||= anchors[index];
      total = Math.min(perimeter, total + length);
      if (hasAnchor) longest = Math.max(longest, total);
    }
  }
  return longest;
}

function perimeterWithWidth(
  wasm: ManifoldToplevel,
  walls: Wall[],
  space: CrossSection,
  width: number,
  front: FrontageSegment[],
): number {
  return withGeometry((own) => {
    const boundaries = sectionRings(space).flatMap(ringSegments);
    const measured = walls.flatMap((wall) => {
      const along = unitDirection(wall);
      const length = segmentLength(wall);
      const breaks = [0, length];
      const add = (point: Vec2) => {
        const offset = dot(subtract(point, wall.a), along);
        if (offset > LINE_TOLERANCE && offset < length - LINE_TOLERANCE) breaks.push(offset);
      };
      for (const edge of boundaries) {
        const a = dot(subtract(edge.a, wall.a), wall.out);
        const b = dot(subtract(edge.b, wall.a), wall.out);
        if (a >= 0 && a <= width) add(edge.a);
        for (const border of [0, width]) {
          if ((a < border && b > border) || (a > border && b < border)) {
            const fraction = (border - a) / (b - a);
            add(pointOffset(edge.a, subtract(edge.b, edge.a), fraction));
          }
        }
      }
      breaks.sort((a, b) => a - b);
      return breaks.slice(1).flatMap((end, index) =>
        end - breaks[index] <= GEOMETRY_EPSILON
          ? []
          : [
              {
                out: wall.out,
                a: pointOffset(wall.a, along, breaks[index]),
                b: pointOffset(wall.a, along, end),
              },
            ],
      );
    });
    const anchors = measured.map((wall) => front.some((road) => faces(wall, road)));
    const lengths = measured.map((wall) => {
      const strip = own(new wasm.CrossSection([parallelStrip(wall, wall.out, width)], 'EvenOdd'));
      return sectionCovers(space, strip, AREA_TOLERANCE) ? segmentLength(wall) : 0;
    });
    // A run can only turn a corner when the designated space also fills the join.
    const segments: Wall[] = [];
    const verified: number[] = [];
    const atFront: boolean[] = [];
    measured.forEach((wall, i) => {
      const j = (i + 1) % measured.length;
      const next = measured[j];
      segments.push(wall);
      verified.push(lengths[i]);
      atFront.push(anchors[i]);
      if (!lengths[i] || !lengths[j]) return;
      const corner = [wall.b, pointOffset(wall.b, wall.out, width), pointOffset(wall.b, next.out, width)];
      const region = own(new wasm.CrossSection([corner], 'EvenOdd'));
      if (!sectionCovers(space, region)) {
        segments.push({ ...wall, a: wall.b });
        verified.push(0);
        atFront.push(false);
      }
    });
    return longestRun(segments, verified, atFront);
  });
}

function touchesFullMouth(segment: Segment, boundary: Segment[]): boolean {
  const points = boundary
    .filter(
      (edge) =>
        pointSegmentDistance(edge.a, segment) <= LINE_TOLERANCE ||
        pointSegmentDistance(segment.a, edge) <= LINE_TOLERANCE,
    )
    .filter((edge) => Math.abs(dot(unitDirection(edge), unitDirection(segment))) > 1 - GEOMETRY_EPSILON);
  return points.some(
    (edge) =>
      pointSegmentDistance(segment.a, edge) <= LINE_TOLERANCE &&
      pointSegmentDistance(segment.b, edge) <= LINE_TOLERANCE,
  );
}

/** Check a straight corridor from the tagged ROW through the plot, including overhead obstructions. */
export function verifyAccess(
  wasm: ManifoldToplevel,
  input: PlotInput,
  front: Frontage[],
  floors: readonly Floor[],
  route: AccessStrip,
  destination: Polygon | undefined,
  minimumWidth: number,
  minimumClearance: number,
  endsAtWall = false,
) {
  const { start, end, width } = route;
  if (!Number.isFinite(width) || width < minimumWidth || samePoint(start, end)) {
    return { pass: false, reason: 'The strip is too narrow or has no length.', clearance: null };
  }
  const crossing = routeCrossing({ a: start, b: end }, width);
  const road = front.find(({ road }) => road.id === route.roadId);
  if (!road || !touchesFullMouth(crossing.start, road.rowEdges)) {
    return {
      pass: false,
      reason: 'The full width must meet a tagged public road frontage.',
      clearance: null,
    };
  }
  return withGeometry((own) => {
    const corridor = own(new wasm.CrossSection([crossing.ring]));
    const plot = own(new wasm.CrossSection([input.ring], 'EvenOdd'));
    if (!sectionCovers(plot, corridor)) {
      return { pass: false, reason: 'The strip leaves the plot.', clearance: null };
    }
    if (destination) {
      const target = own(new wasm.CrossSection(destination, 'EvenOdd'));
      const direction = unitDirection(endsAtWall ? { a: start, b: end } : { a: end, b: start });
      const lip = parallelStrip(crossing.end, direction, LINE_TOLERANCE);
      const inlet = own(new wasm.CrossSection([lip], 'EvenOdd'));
      if (!sectionCovers(target, inlet, AREA_TOLERANCE / 100)) {
        return {
          pass: false,
          reason: endsAtWall
            ? 'The full width must meet the building wall.'
            : 'The full width must connect to the verified open space.',
          clearance: null,
        };
      }
    }
    let clearance = Infinity;
    for (const floor of floors) {
      if (floor.z1 <= 0) continue;
      const overlap = own(corridor.intersect(own(new wasm.CrossSection(floor.polygon, 'EvenOdd'))));
      if (overlap.area() > AREA_TOLERANCE) clearance = Math.min(clearance, Math.max(0, floor.z0));
    }
    const pass = clearance >= minimumClearance && clearance !== 0;
    return {
      pass,
      clearance,
      reason: pass ? undefined : 'A building floor obstructs the strip or reduces its clear height.',
    };
  });
}

export interface PublicWayResult {
  frontage: CheckItem;
  openSpace?: CheckItem;
  access?: CheckItem;
  rearWalkway?: CheckItem;
}

export function checkPublicWay(
  wasm: ManifoldToplevel,
  input: PlotInput,
  floors: readonly Floor[],
  footprint: Polygon,
  openSpace?: Polygon,
  access?: AccessStrip,
): PublicWayResult {
  const b16 = rule('B16').params;
  const roads = frontages(input.roads, plotEdges(input));
  const front = roads.flatMap(({ rowEdges }) => rowEdges);
  const walls = outerWalls(footprint);
  const perimeter = boundaryLength(walls);
  const minimumFacing = perimeter * b16.roadFacingPerimeterShare;
  const storeys = new Set(floors.filter(({ z1 }) => z1 > 0).map(({ level }) => level)).size;
  const height = Math.max(0, ...floors.map(({ z1 }) => z1));
  const candidates = front
    .map((road) => ({
      road,
      length: Math.max(
        0,
        ...walls
          .flat()
          .map((wall) =>
            faces(wall, road) &&
            Math.max(pointSegmentDistance(wall.a, road), pointSegmentDistance(wall.b, road)) <=
              b16.maxDistanceFromRoad + LINE_TOLERANCE
              ? frontageOverlap(wall, road)
              : 0,
          ),
      ),
    }))
    .sort((a, b) => b.length - a.length);
  const facing = candidates[0];
  const onWay = facing && perimeter > 0 && facing.length > minimumFacing + GEOMETRY_EPSILON;
  const exempt = input.type === 'condo' && storeys <= b16.fallback.residentialExemptMaxStoreys;
  const fallback =
    input.type === 'office' || storeys > b16.fallback.storeysOver || height > b16.fallback.heightOver;
  const results: PublicWayResult = {
    frontage: item(
      'frontage',
      'B16',
      'Public-way frontage',
      onWay || exempt || !fallback ? 'pass' : 'info',
      onWay ? 'on a public way' : exempt ? 'residential exemption' : 'uses fallback',
      `Wall > ${formatLength(minimumFacing)} and within ${formatLength(b16.maxDistanceFromRoad)} of the public way`,
      '',
      facing ? `Measured ${formatLength(facing.length)} of qualifying wall.` : undefined,
    ),
  };
  if (input.type === 'office') {
    results.rearWalkway = withGeometry((own) => {
      const width = b16.rearWalkwayCommercial;
      if (!front.length || !walls.length) {
        return item(
          'rear-walkway',
          'B16',
          'Uncovered rear walkway',
          'not checked',
          '—',
          width,
          'm',
          'The building outline or public frontage is missing.',
        );
      }
      const road = facing?.road ?? front[0];
      const rear = walls.flat().filter((wall) => dot(wall.out, road.inward) > 1 - GEOMETRY_EPSILON);
      if (!rear.length) {
        return item(
          'rear-walkway',
          'B16',
          'Uncovered rear walkway',
          'not checked',
          '—',
          width,
          'm',
          'No continuous rear wall was identifiable from the frontage.',
        );
      }
      const plot = own(new wasm.CrossSection([input.ring], 'EvenOdd'));
      const built = own(new wasm.CrossSection(footprint, 'EvenOdd'));
      const unbuilt = own(plot.subtract(built));
      const passes = rear.every((wall) =>
        sectionCovers(unbuilt, own(new wasm.CrossSection([parallelStrip(wall, wall.out, width)], 'EvenOdd'))),
      );
      return item(
        'rear-walkway',
        'B16',
        'Uncovered rear walkway',
        passes,
        passes ? width : 'obstructed',
        width,
        'm',
      );
    });
  }
  if (onWay || exempt || !fallback) return results;
  const { continuousPerimeter, accessRoadWidth, underBuildingClearHeight, tallerStoreysOver } = b16.fallback;
  const threshold = (perimeter * continuousPerimeter.numerator) / continuousPerimeter.denominator;
  const width = storeys > tallerStoreysOver ? b16.frontSpaceOver3Storeys : b16.frontSpace;
  const openLimit = `≥ ${formatLength(threshold)} continuous at ≥ ${formatLength(width)} wide`;
  const accessLimit = `≥ ${accessRoadWidth} m wide, ≥ ${underBuildingClearHeight} m clear under any building`;
  if (!openSpace || !front.length || !walls.length) {
    const reason = 'The front open-space polygon, building boundary or tagged frontage is missing.';
    results.openSpace = item(
      'front-open-space',
      'B16',
      'Continuous front open space',
      'not checked',
      '—',
      openLimit,
      '',
      reason,
    );
    results.access = item(
      'public-way-access',
      'B16',
      'Internal road to public way',
      'not checked',
      '—',
      accessLimit,
      '',
      reason,
    );
    return results;
  }
  return withGeometry((own) => {
    const plot = own(new wasm.CrossSection([input.ring], 'EvenOdd'));
    const built = own(new wasm.CrossSection(footprint, 'EvenOdd'));
    const space = own(new wasm.CrossSection(openSpace, 'EvenOdd'));
    const uncovered = own(space.intersect(own(plot.subtract(built))));
    const pieces = uncovered
      .decompose()
      .map(own)
      .map((component) => ({
        component,
        length: Math.max(0, ...walls.map((wall) => perimeterWithWidth(wasm, wall, component, width, front))),
      }));
    const measured = Math.max(0, ...pieces.map(({ length }) => length));
    const fits = measured + LINE_TOLERANCE >= threshold && perimeter > 0 && sectionCovers(uncovered, space);
    results.openSpace = item(
      'front-open-space',
      'B16',
      'Continuous front open space',
      fits,
      measured,
      openLimit,
      'm',
    );
    if (!access || !fits) {
      results.access = item(
        'public-way-access',
        'B16',
        'Internal road to public way',
        'not checked',
        '—',
        accessLimit,
        '',
        access
          ? 'There is no verified continuous front open space to connect to.'
          : 'No internal access strip was supplied.',
      );
      return results;
    }
    const checks = pieces
      .filter(({ length }) => length + LINE_TOLERANCE >= threshold)
      .map(({ component }) =>
        verifyAccess(
          wasm,
          input,
          roads,
          floors,
          access,
          sectionRings(component),
          accessRoadWidth,
          underBuildingClearHeight,
        ),
      );
    const status = checks.find(({ pass }) => pass) ?? checks[0];
    results.access = item(
      'public-way-access',
      'B16',
      'Internal road to public way',
      status.pass,
      status.clearance === Infinity ? `${access.width} m, open above` : access.width,
      accessLimit,
      '',
      status.reason,
    );
    return results;
  });
}
