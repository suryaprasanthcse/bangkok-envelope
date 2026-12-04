import type { CrossSection, Manifold } from 'manifold-3d';
import { checkDesign } from '../check/check-design';
import { designDefaults } from '../engine/assumptions';
import { buildRegime } from '../engine/envelope';
import { candidateFloorHeight } from '../engine/limits';
import { frontages, plotEdges, type Frontage } from '../engine/site';
import type { EnvelopeResult, PlotInput, RegimeEnvelope, SiteContext, Step } from '../engine/types';
import type { ManifoldToplevel } from '../geo/manifold';
import {
  clipHalfPlane,
  footprintOf,
  frontageOverlap,
  pointOffset,
  routeCrossing,
  takeArea,
} from '../geo/massing';
import {
  areaForLimits,
  dot,
  ringSegments,
  segmentLength,
  signedArea,
  subtract,
  unitDirection,
} from '../geo/polygon';
import type { Vec2 } from '../geo/projection';
import { offsetToArea, sectionRings, withGeometry } from '../geo/sections';
import { openSpaceReq, permeableReq, regimeMaxHeight, rule, type Regime } from '../rules/helpers';
import { programmeParking } from './programme';
import type { AccessStrip, Design, DesignIssue, DesignOptions, Floor } from './types';
import { formatQuantity } from '../format';

const GEOMETRY_MARGIN = 0.001;
const MIN_AREA = 0.01;
const AREA_MARGIN = 0.0001;
const FIRE_ARC_SEGMENTS = 32;
const ROOM_USE = { condo: 'residential', office: 'office' } as const;
type Own = <T extends CrossSection | Manifold>(geometry: T) => T;
type Plate = Omit<Floor, 'use' | 'polygon'> & { shape: CrossSection };

interface Strategy {
  id: Design['id'];
  name: string;
  regime: Regime;
  basement: boolean;
  compact?: boolean;
}

function largestSection(section: CrossSection, own: Own): CrossSection {
  const components = section.decompose().map(own);
  return components.reduce(
    (largest, part) => (part.area() > largest.area() ? part : largest),
    section.isEmpty() ? section : components[0],
  );
}

function foremostRoad(roads: Frontage[]) {
  return [...roads].sort((a, b) => b.longestSide - a.longestSide || b.w - a.w)[0];
}

/** Find a straight corridor along the road normal to the centre of an eligible facade. */
function accessToFacade(
  roads: Frontage[],
  footprint: CrossSection,
  width: number,
  short = false,
): AccessStrip | undefined {
  let best: { distance: number; overlap: number; access: AccessStrip } | undefined;
  const walls = sectionRings(footprint)
    .filter((ring) => signedArea(ring) > 0)
    .flatMap(ringSegments);
  for (const frontage of roads) {
    for (const road of frontage.rowEdges) {
      const axis = unitDirection(road);
      for (const wall of walls) {
        const dir = unitDirection(wall);
        if (dot(dir, axis) < 1 - 1e-7) continue;
        const overlap = frontageOverlap(wall, road);
        if (overlap < width) continue;
        const lo = Math.max(0, dot(subtract(wall.a, road.a), axis));
        const hi = Math.min(segmentLength(road), dot(subtract(wall.b, road.a), axis));
        const start = pointOffset(road.a, axis, (lo + hi) / 2);
        const distance = dot(subtract(wall.a, start), road.inward);
        if (distance <= GEOMETRY_MARGIN) continue;
        const end = pointOffset(start, road.inward, short ? distance / 2 : distance);
        const access = { roadId: frontage.road.id, start, end, width };
        if (!best || distance < best.distance || (distance === best.distance && overlap > best.overlap)) {
          best = { distance, overlap, access };
        }
      }
    }
  }
  return best?.access;
}

function solidOf(wasm: ManifoldToplevel, step: Step, own: Own) {
  return own(wasm.Manifold.ofMesh(new wasm.Mesh(step.mesh)));
}

function fillPlate(
  wasm: ManifoldToplevel,
  plate: Plate,
  parkingNeeded: number,
  lobbyNeeded: number,
  use: Floor['use'],
  direction: Vec2,
  own: Own,
) {
  const { shape, ...level } = plate;
  const parkingArea = Math.min(shape.area(), parkingNeeded);
  let remainder = shape;
  const floors: Floor[] = [];
  let allocated = 0;
  let lobbyArea = 0;
  if (parkingArea > GEOMETRY_MARGIN) {
    const parking = own(takeArea(wasm, remainder, parkingArea, direction));
    remainder = own(remainder.subtract(parking));
    floors.push({ ...level, use: 'parking', polygon: sectionRings(parking) });
    allocated = parking.area();
  }
  if (lobbyNeeded > GEOMETRY_MARGIN && remainder.area() > MIN_AREA) {
    const lobby = own(takeArea(wasm, remainder, lobbyNeeded, direction));
    remainder = own(remainder.subtract(lobby));
    floors.push({ ...level, use: 'lobby', polygon: sectionRings(lobby) });
    lobbyArea = lobby.area();
  }
  if (remainder.area() > GEOMETRY_MARGIN) floors.push({ ...level, use, polygon: sectionRings(remainder) });
  return { floors, parkingArea: allocated, lobbyArea };
}

function buildConcept(
  wasm: ManifoldToplevel,
  input: PlotInput,
  envelope: RegimeEnvelope,
  strategy: Strategy,
  roads: Frontage[],
  roofEnvelope: Step,
  options: DesignOptions,
): Design | undefined {
  if (!envelope.allowed || envelope.limits.gfaMax <= 0) return;
  const [primary] = foremostRoad(roads)?.rowEdges ?? [];
  const inward = primary?.inward ?? [0, 1];
  const towardRoad: Vec2 = [-inward[0], -inward[1]];
  const high = strategy.regime === 'HR';
  const floorHeight = candidateFloorHeight(input);
  const parkingHeight = options.parkingFloorHeight ?? designDefaults.parkingFloorHeight;
  const lobbyHeight = options.lobbyHeight ?? designDefaults.lobbyHeight;
  const unitArea = options.unitArea ?? designDefaults.unitArea;
  const efficiency = options.efficiency ?? designDefaults.efficiency[input.type];
  if (
    ![parkingHeight, lobbyHeight, unitArea, efficiency].every(
      (value) => Number.isFinite(value) && value > 0,
    ) ||
    efficiency > 1
  )
    throw new Error('Concept assumptions must be positive, with efficiency at most one.');
  const { limits } = envelope;
  const final = envelope.steps[8];
  if (!final.volume) return;
  const targetGfa = (strategy.compact ? limits.gfaMax * 0.8 : limits.gfaMax) - AREA_MARGIN;

  return withGeometry((own) => {
    const plot = own(new wasm.CrossSection([input.ring], 'EvenOdd'));
    const available = largestSection(own(new wasm.CrossSection(final.footprint, 'EvenOdd')), own);
    const capacity = Math.min(available.area(), limits.coverageMax);
    const coverTarget = high
      ? capacity * (strategy.basement ? 0.71 : 0.76)
      : capacity * (strategy.compact ? 0.86 : 1);
    const coverage = high
      ? own(offsetToArea(wasm, available, coverTarget))
      : own(takeArea(wasm, available, coverTarget, towardRoad));
    if (coverage.area() <= MIN_AREA) return;
    let tower = coverage;
    if (high) {
      const target = Math.min(coverTarget * 0.9, options.towerPlateTarget ?? designDefaults.towerMaxPlate);
      const offset = primary
        ? own(
            clipHalfPlane(
              wasm,
              coverage,
              inward,
              Math.min(
                ...sectionRings(coverage)
                  .flat()
                  .map((point) => dot(point, inward)),
              ) + 0.5,
            ),
          )
        : coverage;
      tower = largestSection(own(offsetToArea(wasm, offset, target)), own);
      const depth = sectionRings(tower)
        .flat()
        .map((point) => dot(point, inward));
      if (
        tower.area() < designDefaults.towerMinPlate ||
        Math.max(...depth) - Math.min(...depth) < designDefaults.towerMinDepth
      )
        return;
    }
    const buildingSolid = solidOf(wasm, final, own);
    const parapetSolid = roofEnvelope === final ? buildingSolid : solidOf(wasm, roofEnvelope, own);
    const roofMax = Math.min(final.heightMax, regimeMaxHeight(strategy.regime) - GEOMETRY_MARGIN);
    const firstHeight = high ? lobbyHeight : floorHeight;
    const floorCount = Math.floor((roofMax - firstHeight + GEOMETRY_MARGIN) / floorHeight) + 1;
    const above: Plate[] = [];
    let possible = 0;
    for (let level = 0; level < floorCount && possible < targetGfa - MIN_AREA; level++) {
      const z0 = level ? firstHeight + (level - 1) * floorHeight : 0;
      const z1 = firstHeight + level * floorHeight;
      const section = own(buildingSolid.slice(z1));
      const parapet = own(parapetSolid.slice(z1 + designDefaults.parapetHeight));
      const mass = high && level > 2 ? tower : coverage;
      const shape = largestSection(own(wasm.CrossSection.intersection([section, parapet, mass])), own);
      if (shape.area() <= MIN_AREA || (high && level > 2 && shape.area() < designDefaults.towerMinPlate))
        break;
      above.push({ level, z0, z1, shape });
      possible += shape.area();
    }
    if (!above.length) return;
    const moduleArea = rule('P1').params.grossAreaPerSpace;
    const proposedRoof = above.at(-1)!.z1;
    const maximumBasement = strategy.basement ? designDefaults.maxBasements : 0;
    let target = Math.min(targetGfa, possible + maximumBasement * coverage.area());
    let parkArea =
      programmeParking(input.type, target, proposedRoof, coverage.area(), unitArea, efficiency) * moduleArea;
    // A basement can only increase GFA by the area actually dedicated to parking.
    target = Math.min(target, possible + Math.min(parkArea, maximumBasement * coverage.area()));
    parkArea =
      programmeParking(input.type, target, proposedRoof, coverage.area(), unitArea, efficiency) * moduleArea;
    if (parkArea > 0) parkArea += AREA_MARGIN;
    if (parkArea >= target - MIN_AREA) return;
    const floors: Floor[] = [];
    let total = 0;
    let parked = 0;
    for (let depth = 1; depth <= maximumBasement && parked < parkArea - MIN_AREA; depth++) {
      const parking = own(takeArea(wasm, coverage, parkArea - parked, towardRoad));
      const area = parking.area();
      floors.unshift({
        level: -depth,
        z0: -depth * parkingHeight,
        z1: -(depth - 1) * parkingHeight,
        use: 'parking',
        polygon: sectionRings(parking),
      });
      total += area;
      parked += area;
    }
    let lobby = high && input.type === 'condo' ? unitArea / efficiency : 0;
    for (const plate of above) {
      const remaining = target - total;
      if (remaining <= MIN_AREA) break;
      const shape = own(takeArea(wasm, plate.shape, remaining, towardRoad));
      const planned = fillPlate(
        wasm,
        { ...plate, shape },
        Math.max(0, parkArea - parked),
        lobby,
        ROOM_USE[input.type],
        towardRoad,
        own,
      );
      floors.push(...planned.floors);
      parked += planned.parkingArea;
      lobby -= planned.lobbyArea;
      total += shape.area();
    }
    const ground = footprintOf(
      wasm,
      floors.filter(({ z0, z1 }) => z0 === 0 && z1 > 0),
      own,
    );
    const aboveGround = footprintOf(
      wasm,
      floors.filter(({ z1 }) => z1 > 0),
      own,
    );
    const all = footprintOf(wasm, floors, own);
    const open = own(plot.subtract(all));
    let eligiblePlanting = open;
    let fireAccess: AccessStrip | undefined;
    if (high) {
      const buffered = own(
        aboveGround.offset(rule('B7').params.fireLaneWidth, 'Round', 2, FIRE_ARC_SEGMENTS),
      );
      eligiblePlanting = own(open.subtract(buffered));
      const b17 = rule('B17').params.width;
      fireAccess = accessToFacade(roads, ground, b17);
      if (fireAccess) {
        const corridor = own(
          new wasm.CrossSection([
            routeCrossing({ a: fireAccess.start, b: fireAccess.end }, fireAccess.width).ring,
          ]),
        );
        eligiblePlanting = own(eligiblePlanting.subtract(corridor));
      }
    }
    const largest = Math.max(0, ...above.map(({ shape }) => shape.area()));
    const needed = permeableReq(
      openSpaceReq({
        type: input.type,
        gfa: total,
        plotArea: areaForLimits(plot.area()),
        largestFloor: largest,
      }),
    );
    const planting = own(takeArea(wasm, eligiblePlanting, needed, inward));
    const publicWayAccess = accessToFacade(
      roads,
      aboveGround,
      rule('B16').params.fallback.accessRoadWidth,
      true,
    );
    return {
      id: strategy.id,
      name: strategy.name,
      type: input.type,
      regime: strategy.regime,
      floors,
      planting: sectionRings(planting),
      fireAccess,
      unitArea,
      efficiency,
      frontOpenSpace: sectionRings(own(plot.subtract(aboveGround))),
      publicWayAccess,
    };
  });
}

/** A checklist value for a reason line; text values already carry their own units. */
const shown = (value: number | string, unit: string) =>
  typeof value === 'number' ? formatQuantity(value, unit) : value;

export function generateDesigns(
  wasm: ManifoldToplevel,
  input: PlotInput,
  envelope: EnvelopeResult,
  site: SiteContext = {},
  options: DesignOptions = {},
) {
  const roads = frontages(input.roads, plotEdges(input));
  const low = envelope.regimes.LR23.achievableGfa > 0 ? 'LR23' : 'LR9';
  const high: Strategy[] = envelope.regimes.HR.allowed
    ? [
        { id: 'G1', name: 'Tower on podium', regime: 'HR', basement: false },
        { id: 'G3', name: 'Tower with basement parking', regime: 'HR', basement: true },
      ]
    : [];
  const base: Strategy[] = [
    { id: 'G2', name: 'Low-rise block', regime: low, basement: false },
    { id: 'G4', name: 'Low-rise with basement parking', regime: low, basement: true },
  ];
  const compact: Strategy[] = [
    { id: 'G2-compact', name: 'Compact low-rise block', regime: low, basement: false, compact: true },
    {
      id: 'G4-compact',
      name: 'Compact block with basement parking',
      regime: low,
      basement: true,
      compact: true,
    },
  ];
  const designs: Design[] = [];
  const issues: DesignIssue[] = [];
  const lowRoof = buildRegime(wasm, input, low, site, {
    phase: 'A',
    enabledCuts: ['E1', 'E2', 'E3', 'E5', 'E6'],
  }).steps[6];
  for (const strategy of [...high, ...base, ...compact]) {
    if (strategy.compact && designs.length >= 2) break;
    const spec = envelope.regimes[strategy.regime];
    const concept = buildConcept(
      wasm,
      input,
      spec,
      strategy,
      roads,
      strategy.regime === 'HR' ? spec.steps[8] : lowRoof,
      options,
    );
    if (!concept) {
      issues.push({
        id: strategy.id,
        name: strategy.name,
        reason: 'the available envelope cannot fit the concept’s footprint and programme',
      });
      continue;
    }
    const suite = checkDesign(wasm, input, concept, site);
    const failures = suite.items.filter(({ result }) => result === 'fail');
    if (failures.length) {
      issues.push({
        id: strategy.id,
        name: strategy.name,
        reason: `fails ${failures
          .map(
            ({ label, value, limit, unit }) =>
              `${label} (${shown(value, unit)} against ${shown(limit, unit)})`,
          )
          .join(', ')}`,
      });
      continue;
    }
    designs.push(concept);
  }
  return { designs, issues };
}
