import type { CrossSection, Manifold } from 'manifold-3d';
import type { ManifoldToplevel } from '../geo/manifold';
import { areaForLimits, dot, GEOMETRY_EPSILON, lineSegments, signedArea, subtract } from '../geo/polygon';
import type { Vec2 } from '../geo/projection';
import { capsule, circle, meshData, offsetToArea, sectionRings, withGeometry } from '../geo/sections';
import {
  REGIMES,
  regimeAllowed,
  regimeMaxHeight,
  ringSetback,
  roadClassFor,
  roadSetback,
  rule,
  sideSetback,
  waterSetback,
  type Regime,
} from '../rules/helpers';
import type { RuleId } from '../rules/types';
import { planeHeight, selectHeightPlan } from './height-plane';
import { candidateFloorHeight, computeLimits } from './limits';
import { frontages, nearOperatingStation, plotEdges, type Frontage, type PlotEdge } from './site';
import type {
  CutId,
  EngineOptions,
  EnvelopeResult,
  EnvelopeSlice,
  PhaseAEnvelope,
  PlotInput,
  RegimeEnvelope,
  SiteContext,
  Step,
  StepId,
} from './types';

export { heightPlan } from './height-plane';

const DISPLAY_CEILING = 300; // BLUEPRINT §5 upper limit for the plot prism, metres
const STRIP_EFFECT_AREA = 0.01; // m², the BLUEPRINT §6 area tolerance; smaller overlaps are not a strip (D-044)

const stepInfo: Record<StepId, { title: string; note: string }> = {
  E0: { title: 'Plot prism', note: 'Start with the full plot at the display height.' },
  E1: { title: 'No-build strips', note: 'Leave planned road land, planting strips and bank setbacks open.' },
  E2: { title: 'Road building line', note: 'Move the building line back from each road.' },
  E3: { title: 'Side and rear distances', note: 'Keep clear space along the remaining boundaries.' },
  E4: { title: 'Regime height cap', note: 'Apply the regime roof limit and road access requirements.' },
  E5: { title: 'Height plane', note: 'Limit height by the distance to the far edge of the governing road.' },
  E6: { title: 'Special-area caps', note: 'Apply lower heights where special areas cross the plot.' },
  E7: { title: 'Area limits', note: 'Show the allowable floor and coverage areas.' },
  E8: { title: 'Final envelope', note: 'Show the resulting envelope and floor-level slices.' },
};

function prepare(input: PlotInput, site: SiteContext, phase?: 'A' | 'B') {
  const edges = plotEdges(input);
  const front = frontages(input.roads, edges);
  const access = front.map((f) => ({ ...f, frontage: f.longestSide }));
  const nearStation = phase !== 'A' && nearOperatingStation(edges, site);
  return { edges, front, access, nearStation };
}

function plannedStrips(front: Frontage[]): Vec2[][] {
  return front.flatMap(({ oldEdges, rowEdges }) => {
    if (oldEdges === rowEdges) return [];
    return rowEdges.flatMap((segment) => {
      const old = oldEdges.reduce((best, edge) =>
        Math.abs(dot(edge.inward, subtract(segment.a, edge.a))) <
        Math.abs(dot(best.inward, subtract(segment.a, best.a)))
          ? edge
          : best,
      );
      const offset = (point: Vec2): Vec2 => {
        const d = Math.max(0, dot(old.inward, subtract(point, old.a)));
        return [point[0] - d * old.inward[0], point[1] - d * old.inward[1]];
      };
      const ring = [offset(segment.a), offset(segment.b), segment.b, segment.a];
      const area = signedArea(ring);
      if (Math.abs(area) <= GEOMETRY_EPSILON) return [];
      return [area > 0 ? ring : ring.reverse()];
    });
  });
}

function sliceSolid(solid: Manifold, z: number): EnvelopeSlice {
  const section = solid.slice(z);
  try {
    return { z, area: section.area(), polygons: sectionRings(section) };
  } finally {
    section.delete();
  }
}

/** Slice a serialized envelope in local metres. */
export function envelopeSlice(wasm: ManifoldToplevel, step: Step, z: number): EnvelopeSlice {
  if (step.volume === 0 || z < 0 || z > step.heightMax) return { z, area: 0, polygons: [] };
  return withGeometry((own) => sliceSolid(own(wasm.Manifold.ofMesh(new wasm.Mesh(step.mesh))), z));
}

/** Read the upper surface at a point, including points on the footprint boundary. */
export function envelopeHeightAt(step: Step, point: Vec2): number {
  const { vertProperties, triVerts, numProp } = step.mesh;
  let height = 0;
  for (let j = 0; j < triVerts.length; j += 3) {
    const a = triVerts[j] * numProp;
    const b = triVerts[j + 1] * numProp;
    const c = triVerts[j + 2] * numProp;
    const dx = point[0] - vertProperties[a];
    const dy = point[1] - vertProperties[a + 1];
    const ux = vertProperties[b] - vertProperties[a];
    const uy = vertProperties[b + 1] - vertProperties[a + 1];
    const vx = vertProperties[c] - vertProperties[a];
    const vy = vertProperties[c + 1] - vertProperties[a + 1];
    const det = ux * vy - uy * vx;
    if (Math.abs(det) <= GEOMETRY_EPSILON) continue;
    const u = (dx * vy - dy * vx) / det;
    const v = (ux * dy - uy * dx) / det;
    if (u < -GEOMETRY_EPSILON || v < -GEOMETRY_EPSILON || u + v > 1 + GEOMETRY_EPSILON) continue;
    height = Math.max(
      height,
      (1 - u - v) * vertProperties[a + 2] + u * vertProperties[b + 2] + v * vertProperties[c + 2],
    );
  }
  return height;
}

function buildPrepared(
  wasm: ManifoldToplevel,
  input: PlotInput,
  regime: Regime,
  site: SiteContext,
  context: ReturnType<typeof prepare>,
  options: EngineOptions & { phase: 'A' },
): PhaseAEnvelope;
function buildPrepared(
  wasm: ManifoldToplevel,
  input: PlotInput,
  regime: Regime,
  site: SiteContext,
  context: ReturnType<typeof prepare>,
  options: EngineOptions & { phase?: 'B' },
): RegimeEnvelope;
function buildPrepared(
  wasm: ManifoldToplevel,
  input: PlotInput,
  regime: Regime,
  site: SiteContext,
  { edges, front, access, nearStation }: ReturnType<typeof prepare>,
  options: EngineOptions,
): PhaseAEnvelope | RegimeEnvelope {
  const active = (id: CutId) => !options.enabledCuts || options.enabledCuts.includes(id);
  const { Manifold, CrossSection } = wasm;
  const ring = edges.map(({ a }) => a);
  const plan = selectHeightPlan(edges, front, site, options.buildingFootprint);
  const displayHeight = plan.planes.length
    ? Math.max(
        0,
        Math.min(
          DISPLAY_CEILING,
          Math.max(...plan.planes.flatMap((plane) => ring.map((point) => planeHeight(plane, point)))),
        ),
      )
    : DISPLAY_CEILING;
  const verdict = regimeAllowed(regime, access);
  const provisional = input.options?.riversideProvisional !== false;

  return withGeometry((own) => {
    const emptySolid = () =>
      own(
        Manifold.ofMesh(
          new wasm.Mesh({
            numProp: 3,
            vertProperties: new Float32Array(),
            triVerts: new Uint32Array(),
          }),
        ),
      );
    const prism = (shape: CrossSection, height: number) =>
      height <= 0 || shape.isEmpty() ? emptySolid() : own(Manifold.extrude(shape, height));
    const plot = own(new CrossSection([ring], 'EvenOdd'));
    const plotArea = areaForLimits(plot.area());
    let section = plot;
    let solid = prism(plot, displayHeight);
    let snapshot: Omit<
      Step,
      'id' | 'title' | 'ruleIds' | 'status' | 'note' | 'removedArea' | 'removedVolume'
    >;
    let lastSolid: Manifold | undefined;
    const steps: Step[] = [];
    const save = (id: StepId, ruleIds: RuleId[], note = stepInfo[id].note) => {
      if (solid !== lastSolid) {
        const bottom = own(solid.slice(0));
        snapshot = {
          mesh: meshData(solid),
          footprint: sectionRings(bottom),
          footprintArea: bottom.area(),
          heightMax: solid.isEmpty() ? 0 : solid.boundingBox().max[2],
          volume: Math.max(0, solid.volume()),
        };
        lastSolid = solid;
      }
      const previous = steps.at(-1);
      const status = ruleIds.some((id) => rule(id).status === 'A')
        ? 'A'
        : ruleIds.some((id) => rule(id).status === 'I')
          ? 'I'
          : 'V';
      steps.push({
        ...snapshot,
        ...stepInfo[id],
        id,
        ruleIds,
        note,
        status,
        removedArea: previous ? Math.max(0, previous.footprintArea - snapshot.footprintArea) : 0,
        removedVolume: previous ? Math.max(0, previous.volume - snapshot.volume) : 0,
        ...(id === 'E5' && active('E5') ? { heightPlan: plan } : {}),
      });
    };
    const removePlanMask = (masks: CrossSection[]) => {
      if (!masks.length) return;
      const mask = masks.length === 1 ? masks[0] : own(CrossSection.union(masks));
      if (mask.isEmpty()) return;
      section = own(section.subtract(mask));
      solid = prism(section, displayHeight);
    };
    const buffered = (segments: { a: Vec2; b: Vec2 }[], distance: number) =>
      own(
        new CrossSection(
          segments.map((segment) => capsule(segment, distance)),
          'Positive',
        ),
      );
    const riversideRule = rule('SA2').params;
    const bank = (site.riversideBankLines ?? []).flatMap(lineSegments);
    const riverBandMasks = (index: number): CrossSection[] => {
      const { from, to } = riversideRule.bands[index];
      const supplied = (site.riversideBands ?? []).filter((band) => band.index === index);
      if (supplied.length) return supplied.map(({ polygon }) => own(new CrossSection(polygon, 'EvenOdd')));
      if (!bank.length) return [];
      const outer = buffered(bank, to);
      return [from > 0 ? own(outer.subtract(buffered(bank, from))) : outer];
    };

    save('E0', []);
    const strips: RuleId[] = [];
    if (active('E1')) {
      const masks: CrossSection[] = [];
      // A strip and its rules count only when the strip covers part of this plot (D-044), not merely because
      // the site data holds such a strip somewhere.
      const addStrip = (ruleIds: RuleId[], parts: CrossSection[]) => {
        if (!parts.length) return;
        const mask = parts.length === 1 ? parts[0] : own(CrossSection.union(parts));
        if (own(section.intersect(mask)).area() <= STRIP_EFFECT_AREA) return;
        masks.push(mask);
        for (const id of ruleIds) if (!strips.includes(id)) strips.push(id);
      };
      const planned = plannedStrips(front);
      addStrip(
        ['Z10'],
        [
          ...(site.plannedRightsOfWay ?? []).map((polygon) => own(new CrossSection(polygon, 'EvenOdd'))),
          ...(planned.length ? [own(new CrossSection(planned, 'Positive'))] : []),
        ],
      );
      const l2 = front.filter(({ road }) => road.l2Listed).flatMap(({ rowEdges }) => rowEdges);
      if (l2.length) addStrip(['Z9'], [buffered(l2, rule('Z9').params.l2Strip)]);
      const water = edges.filter(
        (edge): edge is PlotEdge & { tag: Extract<PlotEdge['tag'], { kind: 'water' }> } =>
          edge.tag.kind === 'water',
      );
      if (water.length) {
        addStrip(
          ['Z9', 'B2'],
          [
            own(
              new CrossSection(
                water.map((edge) => capsule(edge, waterSetback(edge.tag.widthClass))),
                'Positive',
              ),
            ),
          ],
        );
      }
      if (provisional) {
        addStrip(
          ['SA2'],
          riversideRule.bands.flatMap((band, index) => (band.maxHeight === 0 ? riverBandMasks(index) : [])),
        );
      }
      removePlanMask(masks);
    }
    save(
      'E1',
      strips,
      strips.includes('SA2') ? stepInfo.E1.note + ' The riverside band is provisional.' : undefined,
    );

    const roof = regimeMaxHeight(regime);
    const ringDistance = ringSetback(roof);
    if (active('E2') && front.length) {
      const masks = front.map((f) =>
        buffered(f.rowEdges, Math.max(roadSetback(f.w, roadClassFor(regime)), ringDistance)),
      );
      removePlanMask(masks);
    }
    save('E2', active('E2') && front.length ? ['B1', 'B5', ...(regime === 'HR' ? ['B7' as const] : [])] : []);

    const remaining = edges.filter(({ tag }) => tag.kind !== 'road');
    if (active('E3') && remaining.length) {
      removePlanMask([buffered(remaining, Math.max(sideSetback(regime), ringDistance))]);
    }
    save(
      'E3',
      active('E3') && remaining.length ? ['B4', 'B5', ...(regime === 'HR' ? ['B7' as const] : [])] : [],
    );

    if (active('E4')) {
      if (!verdict.allowed) solid = emptySolid();
      else if (roof < displayHeight) solid = prism(section, roof);
    }
    save(
      'E4',
      active('E4') ? (regime === 'HR' ? ['B8'] : ['B6']) : [],
      active('E4') && !verdict.allowed ? verdict.reason : undefined,
    );

    if (active('E5') && !solid.isEmpty()) {
      for (const {
        gradient: [dx, dy],
        intercept,
      } of plan.planes) {
        const norm = Math.hypot(dx, dy, 1);
        solid = own(solid.trimByPlane([dx / norm, dy / norm, -1 / norm], -intercept / norm));
      }
    }
    save('E5', active('E5') && plan.planes.length ? ['B3'] : []);

    const capRegion = (region: CrossSection, cap: number): boolean => {
      if (solid.isEmpty() || solid.boundingBox().max[2] <= cap) return false;
      const overlap = own(section.intersect(region));
      if (overlap.isEmpty()) return false;
      const excess = own(prism(overlap, displayHeight - cap).translate([0, 0, cap]));
      const before = solid.volume();
      solid = own(solid.subtract(excess));
      return before - solid.volume() > GEOMETRY_EPSILON;
    };
    const special: RuleId[] = [];
    if (active('E6')) {
      if (site.taksinCenter) {
        const center = site.taksinCenter;
        for (const zone of rule('SA1').params.zones) {
          const region = own(new CrossSection([circle(center, zone.outerRadius)], 'Positive'));
          if (capRegion(region, zone.maxHeight) && !special.includes('SA1')) special.push('SA1');
        }
      }
      if (provisional) {
        riversideRule.bands.forEach((band, index) => {
          for (const shape of riverBandMasks(index)) {
            if (capRegion(shape, band.maxHeight) && !special.includes('SA2')) special.push('SA2');
          }
        });
      }
    }
    save(
      'E6',
      special,
      special.includes('SA2')
        ? 'Apply the provisional riverside caps (unverified secondary sources).'
        : undefined,
    );

    const phaseA: PhaseAEnvelope = { regime, steps, allowed: verdict.allowed, reason: verdict.reason };
    if (options.phase === 'A') return phaseA;
    const final = steps[6];
    const limits = computeLimits(
      input,
      regime,
      front,
      access,
      nearStation,
      plotArea,
      final.footprintArea,
      final.heightMax,
      verdict.allowed,
    );
    const floorHeight = candidateFloorHeight(input);
    const slices: EnvelopeSlice[] = [];
    let achievableGfa = 0;
    let cumulative = 0;
    let farFillHeight: number | null = null;
    const floors = Math.floor((final.heightMax + GEOMETRY_EPSILON) / floorHeight);
    for (let floor = 1; floor <= floors; floor++) {
      const z = floor * floorHeight;
      const slice = sliceSolid(solid, Math.min(z, final.heightMax - GEOMETRY_EPSILON));
      slices.push({ ...slice, z });
      achievableGfa += Math.min(slice.area, limits.coverageMax);
      if (farFillHeight === null && limits.gfaMax > 0 && cumulative + slice.area >= limits.gfaMax) {
        farFillHeight = (floor - 1 + (limits.gfaMax - cumulative) / slice.area) * floorHeight;
      }
      cumulative += slice.area;
    }
    const inner = own(offsetToArea(wasm, plot, limits.coverageMax));
    const coverageBand = sectionRings(own(plot.subtract(inner)));
    save('E7', [
      'Z1',
      'Z2',
      'B10',
      ...(input.type === 'office' ? ['Z4' as const] : []),
      ...(regime === 'HR' ? (['B8', 'B9'] as const) : (['B6'] as const)),
    ]);
    save('E8', [...new Set(steps.flatMap(({ ruleIds }) => ruleIds))]);
    return {
      ...phaseA,
      limits,
      slices,
      achievableGfa: Math.min(limits.gfaMax, achievableGfa),
      farFillHeight,
      coverageBand,
    };
  });
}

export function buildRegime(
  wasm: ManifoldToplevel,
  input: PlotInput,
  regime: Regime,
  site: SiteContext,
  options: EngineOptions & { phase: 'A' },
): PhaseAEnvelope;
export function buildRegime(
  wasm: ManifoldToplevel,
  input: PlotInput,
  regime: Regime,
  site?: SiteContext,
  options?: EngineOptions & { phase?: 'B' },
): RegimeEnvelope;
export function buildRegime(
  wasm: ManifoldToplevel,
  input: PlotInput,
  regime: Regime,
  site: SiteContext = {},
  options: EngineOptions = {},
): PhaseAEnvelope | RegimeEnvelope {
  const prepared = prepare(input, site, options.phase);
  return options.phase === 'A'
    ? buildPrepared(wasm, input, regime, site, prepared, { ...options, phase: 'A' })
    : buildPrepared(wasm, input, regime, site, prepared, { ...options, phase: 'B' });
}

export function buildEnvelope(
  wasm: ManifoldToplevel,
  input: PlotInput,
  site: SiteContext = {},
): EnvelopeResult {
  const prepared = prepare(input, site);
  const regimes = {
    LR9: buildPrepared(wasm, input, 'LR9', site, prepared, {}),
    LR23: buildPrepared(wasm, input, 'LR23', site, prepared, {}),
    HR: buildPrepared(wasm, input, 'HR', site, prepared, {}),
  };
  const regimesAllowed = REGIMES.filter((regime) => regimes[regime].allowed);
  const requested = input.options?.regime;
  const selectedRegime =
    requested && requested !== 'auto' && regimes[requested].allowed
      ? requested
      : regimesAllowed.reduce((best, regime) =>
          regimes[regime].achievableGfa > regimes[best].achievableGfa ? regime : best,
        );
  return {
    plotArea: areaForLimits(regimes.LR9.steps[0].footprintArea),
    nearStation: prepared.nearStation,
    regimes,
    regimesAllowed,
    regimeReasons: { LR9: regimes.LR9.reason, LR23: regimes.LR23.reason, HR: regimes.HR.reason },
    selectedRegime,
    limits: regimes[selectedRegime].limits,
  };
}
