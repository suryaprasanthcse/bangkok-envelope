import type { CrossSection, Manifold } from 'manifold-3d';
import type { Floor } from '../designs/types';
import type { Polygon } from '../engine/types';
import type { ManifoldToplevel } from './manifold';
import { dot, segmentLength, subtract, unitDirection, type Segment } from './polygon';
import type { Vec2 } from './projection';
import { sectionRings, withGeometry } from './sections';

type Own = <T extends CrossSection | Manifold>(geometry: T) => T;

export function pointOffset(point: Vec2, direction: Vec2, distance: number): Vec2 {
  return [point[0] + direction[0] * distance, point[1] + direction[1] * distance];
}

export function parallelStrip(segment: Segment, normal: Vec2, width: number): Vec2[] {
  return [segment.a, segment.b, pointOffset(segment.b, normal, width), pointOffset(segment.a, normal, width)];
}

export function routeCrossing(segment: Segment, width: number) {
  const [x, y] = unitDirection(segment);
  const across: Vec2 = [-y, x];
  const left = (point: Vec2) => pointOffset(point, across, width / 2);
  const right = (point: Vec2) => pointOffset(point, across, -width / 2);
  return {
    start: { a: right(segment.a), b: left(segment.a) },
    end: { a: right(segment.b), b: left(segment.b) },
    ring: [right(segment.a), right(segment.b), left(segment.b), left(segment.a)],
  };
}

export function sectionCovers(whole: CrossSection, part: CrossSection, areaTolerance = 0.001): boolean {
  const outside = part.subtract(whole);
  try {
    return outside.area() <= areaTolerance;
  } finally {
    outside.delete();
  }
}

/** Clip to the side of a line in the specified direction. */
export function clipHalfPlane(
  wasm: ManifoldToplevel,
  section: CrossSection,
  normal: Vec2,
  offset: number,
): CrossSection {
  const { min, max } = section.bounds();
  const points: Vec2[] = [min, [min[0], max[1]], max, [max[0], min[1]]];
  const along: Vec2 = [-normal[1], normal[0]];
  const t = points.map((point) => dot(point, along));
  const far = points.map((point) => dot(point, normal));
  const low = Math.min(...t) - 1;
  const high = Math.max(...t) + 1;
  const upper = Math.max(...far) + 1;
  if (offset >= upper) return new wasm.CrossSection([]);
  const at = (u: number, v: number): Vec2 => [u * normal[0] + v * along[0], u * normal[1] + v * along[1]];
  const mask = new wasm.CrossSection([[at(offset, low), at(upper, low), at(upper, high), at(offset, high)]]);
  try {
    return section.intersect(mask);
  } finally {
    mask.delete();
  }
}

/** Cut a part of the section to a target area, keeping the side toward the chosen direction. */
export function takeArea(
  wasm: ManifoldToplevel,
  section: CrossSection,
  target: number,
  normal: Vec2,
): CrossSection {
  if (target <= 0) return new wasm.CrossSection([]);
  if (target >= section.area()) return new wasm.CrossSection(section.toPolygons());
  const { min, max } = section.bounds();
  const bounds = [min, [min[0], max[1]], [max[0], min[1]], max].map((point) => dot(point as Vec2, normal));
  let low = Math.min(...bounds);
  let high = Math.max(...bounds);
  while (high - low > 1e-8) {
    const midpoint = (low + high) / 2;
    const cut = clipHalfPlane(wasm, section, normal, midpoint);
    const area = cut.area();
    cut.delete();
    if (area >= target) low = midpoint;
    else high = midpoint;
  }
  return clipHalfPlane(wasm, section, normal, low);
}

export function frontageOverlap(wall: Segment, road: Segment): number {
  const axis = unitDirection(road);
  const a = dot(subtract(wall.a, road.a), axis);
  const b = dot(subtract(wall.b, road.a), axis);
  return Math.max(0, Math.min(segmentLength(road), Math.max(a, b)) - Math.max(0, Math.min(a, b)));
}

export function footprintOf(wasm: ManifoldToplevel, floors: readonly Floor[], own: Own): CrossSection {
  const sections = floors.map(({ polygon }) => own(new wasm.CrossSection(polygon, 'EvenOdd')));
  return sections.length ? own(wasm.CrossSection.union(sections)) : own(new wasm.CrossSection([]));
}

export function polygonArea(wasm: ManifoldToplevel, polygon: Polygon): number {
  return withGeometry((own) => own(new wasm.CrossSection(polygon, 'EvenOdd')).area());
}

export function floorGeometry(wasm: ManifoldToplevel, floors: readonly Floor[]) {
  return withGeometry((own) => {
    const sections = floors.map(({ polygon }) => own(new wasm.CrossSection(polygon, 'EvenOdd')));
    const levels = new Map<number, CrossSection[]>();
    floors.forEach(({ level }, i) => {
      const pieces = levels.get(level);
      if (pieces) pieces.push(sections[i]);
      else levels.set(level, [sections[i]]);
    });
    const above = floors.filter(({ z1 }) => z1 > 0);
    const levelAreas = [...levels.values()].map((pieces) => own(wasm.CrossSection.union(pieces)).area());
    const outline = sections.length ? own(wasm.CrossSection.union(sections)) : own(new wasm.CrossSection([]));
    const building = footprintOf(wasm, above, own);
    return {
      areas: sections.map((section) => section.area()),
      largestFloor: Math.max(0, ...levelAreas),
      areaByLevel: levelAreas.reduce((sum, area) => sum + area, 0),
      footprint: sectionRings(outline),
      coverage: outline.area(),
      aboveFootprint: sectionRings(building),
      roof: Math.max(0, ...above.map(({ z1 }) => z1)),
      storeys: new Set(above.map(({ level }) => level)).size,
    };
  });
}
