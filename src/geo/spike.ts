// P0 spike: proves the manifold-3d operations the engine needs (BLUEPRINT §2).
import type { ManifoldToplevel } from './manifold';
import type { Vec2 } from './projection';
import { L1, R1 } from './fixtures';

export interface SpikeResult {
  r1InsetSliceArea: number;
  l1InsetSliceArea: number;
  r1PlaneHeightAt20_6: number;
  r1PlaneHeightAt20_44: number;
  r1TrimmedVolume: number;
  mesh: { vertProperties: number[]; triVerts: number[]; numProp: number };
}

/** Arc polygonisation: 5 cm chord tolerance (BLUEPRINT §5). */
export function circularSegments(radius: number, tol = 0.05): number {
  const theta = 2 * Math.acos(1 - tol / radius);
  return Math.max(8, Math.ceil((2 * Math.PI) / theta));
}

/** Highest z of the solid over a tiny column centred on (x, y). */
export function heightAt(
  wasm: ManifoldToplevel,
  solid: InstanceType<ManifoldToplevel['Manifold']>,
  x: number,
  y: number,
  half = 0.001,
): number {
  const { Manifold } = wasm;
  const col = Manifold.cube([2 * half, 2 * half, 1000]).translate([x - half, y - half, -1]);
  const cut = solid.intersect(col);
  const h = cut.isEmpty() ? 0 : cut.boundingBox().max[2];
  col.delete();
  cut.delete();
  return h;
}

export function runSpike(wasm: ManifoldToplevel): SpikeResult {
  const { CrossSection, Manifold } = wasm;
  const inset = 6;
  const segs = circularSegments(inset);

  const sliceArea = (ring: Vec2[]): number => {
    const cs = new CrossSection([ring]);
    const off = cs.offset(-inset, 'Round', 2, segs);
    const prism = Manifold.extrude(off, 10);
    const sl = prism.slice(1);
    const a = sl.area();
    [cs, off, prism, sl].forEach((o) => o.delete());
    return a;
  };

  const r1Area = sliceArea(R1);
  const l1Area = sliceArea(L1);

  // R1 prism, 6 m inset, trimmed by z ≤ 2(30 + y): keep −2y + z ≤ 60, i.e. n = (0, 2, −1), n·p ≥ −60.
  const cs = new CrossSection([R1]);
  const off = cs.offset(-inset, 'Round', 2, segs);
  const prism = Manifold.extrude(off, 300);
  const n: [number, number, number] = [0, 2, -1];
  const len = Math.hypot(...n);
  const trimmed = prism.trimByPlane([n[0] / len, n[1] / len, n[2] / len], -60 / len);
  const h1 = heightAt(wasm, trimmed, 20, 6 + 0.002);
  const h2 = heightAt(wasm, trimmed, 20, 44 - 0.002);
  const vol = trimmed.volume();
  const m = trimmed.getMesh();
  const mesh = {
    vertProperties: Array.from(m.vertProperties),
    triVerts: Array.from(m.triVerts),
    numProp: m.numProp,
  };
  [cs, off, prism, trimmed].forEach((o) => o.delete());

  return {
    r1InsetSliceArea: r1Area,
    l1InsetSliceArea: l1Area,
    r1PlaneHeightAt20_6: h1,
    r1PlaneHeightAt20_44: h2,
    r1TrimmedVolume: vol,
    mesh,
  };
}
