import {
  farBonusRain,
  hrAccessGfaCap,
  isLargeForParking,
  officeCap,
  openSpaceReq,
  parkingReq,
  regimeMaxGfa,
  rule,
  type BuildingKind,
  type FrontageRoad,
  type Regime,
} from '../rules/helpers';
import type { Limits, PlotInput } from './types';

/** D-022 concept defaults, in metres. */
const FLOOR_HEIGHT: Record<BuildingKind, number> = { condo: 3.2, office: 4.0 };

export function candidateFloorHeight(input: PlotInput): number {
  const height = input.options?.floorHeight ?? FLOOR_HEIGHT[input.type];
  if (!Number.isFinite(height) || height <= 0) throw new Error('Floor height must be positive');
  return height;
}

type AreaLimit = Pick<Limits, 'gfaMax' | 'gfaBinding' | 'gfaRule'>;

function parkingAtCap(
  type: BuildingKind,
  totalArea: number,
  height: number,
  largestFloor: number,
): Pick<Limits, 'parkingRequired' | 'parkingAllocated'> {
  const isLarge = isLargeForParking({ height, totalArea, largestFloor });
  if (type === 'condo') {
    const required = parkingReq({ type, totalArea, isLarge });
    return { parkingRequired: required, parkingAllocated: required };
  }

  // D-011 and D-034: allocate the parking module within GFA, then apply B12 to the remaining office area.
  const moduleArea = rule('P1').params.grossAreaPerSpace;
  const requiredAt = (allocated: number) =>
    parkingReq({ type, totalArea, isLarge, officeArea: Math.max(0, totalArea - allocated * moduleArea) });
  let low = parkingReq({ type, totalArea, isLarge });
  let high = parkingReq({ type, totalArea, isLarge, officeArea: totalArea });
  while (low < high) {
    const spaces = Math.floor((low + high) / 2);
    if (requiredAt(spaces) > spaces) low = spaces + 1;
    else high = spaces;
  }
  return { parkingRequired: requiredAt(low), parkingAllocated: low };
}

export function computeLimits(
  input: PlotInput,
  regime: Regime,
  front: FrontageRoad[],
  access: FrontageRoad[],
  nearStation: boolean,
  plotArea: number,
  footprintArea: number,
  heightMax: number,
  allowed: boolean,
): Limits {
  const rain = input.options?.rainwaterVolume;
  const far = rain === undefined ? rule('Z1').params.far : farBonusRain(plotArea, rain);
  const caps: AreaLimit[] = [{ gfaMax: far * plotArea, gfaBinding: 'FAR', gfaRule: 'Z1' }];
  if (input.type === 'office') {
    const roads = front.length ? front : [{ w: 0, frontage: 0, continuesThrough: false }];
    const gfaMax = Math.max(...roads.map((road) => officeCap({ ...road, nearStation })));
    caps.push({ gfaMax, gfaBinding: 'office tier', gfaRule: 'Z4' });
  }
  if (regime === 'HR') {
    caps.push(
      { gfaMax: allowed ? hrAccessGfaCap(access) : 0, gfaBinding: 'road access', gfaRule: 'B8' },
      { gfaMax: rule('B9').params.far * plotArea, gfaBinding: 'high-rise FAR', gfaRule: 'B9' },
    );
  } else {
    // Report the last hundredth of a square metre below the exclusive limit (A3).
    caps.push({ gfaMax: regimeMaxGfa(regime) - 0.01, gfaBinding: 'extra-large threshold', gfaRule: 'B6' });
  }
  const cap = caps.reduce((a, b) => (b.gfaMax < a.gfaMax ? b : a));
  const space = openSpaceReq({ type: input.type, gfa: cap.gfaMax, plotArea, largestFloor: footprintArea });
  return {
    ...cap,
    openSpaceReq: space,
    coverageMax: Math.max(0, plotArea - space),
    heightMax,
    ...parkingAtCap(input.type, cap.gfaMax, heightMax, footprintArea),
  };
}
