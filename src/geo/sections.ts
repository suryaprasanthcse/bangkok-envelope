import type { CrossSection, Manifold, MeshOptions } from 'manifold-3d';
import type { ManifoldToplevel } from './manifold';
import { type Segment } from './polygon';
import type { Vec2 } from './projection';

const ARC_TOLERANCE = 0.05; // BLUEPRINT §5, metres

function arcSegments(radius: number, angle: number, tolerance = ARC_TOLERANCE): number {
  return Math.max(4, Math.ceil(angle / (2 * Math.acos(Math.max(0, 1 - tolerance / radius)))));
}

export function capsule({ a, b }: Segment, radius: number): Vec2[] {
  const heading = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const count = arcSegments(radius, Math.PI);
  const ring: Vec2[] = [];
  for (const [center, start] of [
    [b, heading - Math.PI / 2],
    [a, heading + Math.PI / 2],
  ] as const) {
    for (let i = 0; i <= count; i++) {
      const angle = start + (i * Math.PI) / count;
      ring.push([center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)]);
    }
  }
  return ring;
}

export function circle(center: Vec2, radius: number): Vec2[] {
  // A plot can touch only a small crescent of a cap zone. Resolve it to 5 mm.
  const count = arcSegments(radius, 2 * Math.PI, 0.005);
  return Array.from({ length: count }, (_, i) => {
    const angle = (i * 2 * Math.PI) / count;
    return [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)];
  });
}

export function sectionRings(section: CrossSection): Vec2[][] {
  return section.toPolygons().map((ring) => ring.map(([x, y]) => [x, y]));
}

/** Serialize the mesh without retaining a WASM handle. */
export function meshData(solid: Manifold): MeshOptions {
  const mesh = solid.getMesh();
  return {
    numProp: mesh.numProp,
    vertProperties: mesh.vertProperties.slice(),
    triVerts: mesh.triVerts.slice(),
    mergeFromVert: mesh.mergeFromVert.slice(),
    mergeToVert: mesh.mergeToVert.slice(),
  };
}

/** Own temporary geometry for one computation and release it even if an operation throws. */
export function withGeometry<T>(
  compute: (own: <G extends CrossSection | Manifold>(geometry: G) => G) => T,
): T {
  const retained: (CrossSection | Manifold)[] = [];
  try {
    return compute((geometry) => {
      retained.push(geometry);
      return geometry;
    });
  } finally {
    for (let i = retained.length - 1; i >= 0; i--) retained[i].delete();
  }
}

/** Inset to a target area using the same round joins as the envelope. */
export function offsetToArea(wasm: ManifoldToplevel, section: CrossSection, target: number): CrossSection {
  if (target <= 0) return new wasm.CrossSection([]);
  if (target >= section.area()) return new wasm.CrossSection(section.toPolygons(), 'EvenOdd');
  const { min, max } = section.bounds();
  let low = 0;
  let high = Math.min(max[0] - min[0], max[1] - min[1]) / 2;
  // Stop after one millimetre of edge travel (BLUEPRINT §5).
  while (high - low > 0.001) {
    const distance = (low + high) / 2;
    const inner = section.offset(-distance, 'Round', 2, arcSegments(distance, 2 * Math.PI));
    const area = inner.area();
    inner.delete();
    if (area > target) low = distance;
    else high = distance;
  }
  return section.offset(-high, 'Round', 2, arcSegments(high, 2 * Math.PI));
}
