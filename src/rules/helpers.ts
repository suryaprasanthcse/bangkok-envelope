// Typed helpers over the compiled rules pack (BLUEPRINT §10, stage S3).
// Every legal number comes from compiled.json; nothing here hard-codes a legal value (CLAUDE.md rule 6).
import raw from './compiled.json';
import type { CompiledPack, CompiledRule, RuleId } from './types';

export const pack = raw as unknown as CompiledPack;

export function rule<K extends RuleId>(id: K): CompiledRule<K> {
  return pack.rules[id];
}

export type Regime = 'LR9' | 'LR23' | 'HR'; // D-020
export const REGIMES: readonly Regime[] = ['LR9', 'LR23', 'HR'];
export type BuildingKind = 'condo' | 'office';

/**
 * Road-setback class (RESEARCH table 3.2b).
 * light = ≤ 2 storeys, ≤ 8 m, residential, not large; strict = over 2 storeys or 8 m, large, or commercial
 * (offices); hr = high-rise or extra-large. The engine uses strict for LR9 and LR23 (a 9 m building may exceed
 * 8 m) and hr for HR.
 */
export type RoadClass = 'light' | 'strict' | 'hr';

export function roadClassFor(regime: Regime): RoadClass {
  return regime === 'HR' ? 'hr' : 'strict';
}

/** Setback from the plot's frontage edge for a road of ROW width w (B1, B7; centreline = edge + w/2, D-005). */
export function roadSetback(w: number, cls: RoadClass): number {
  const b1 = rule('B1').params;
  const any = w < b1.anyBuilding.roadBelow ? Math.max(0, b1.anyBuilding.fromCentreline - w / 2) : 0;
  if (cls === 'light') return any;
  const s = b1.strict;
  let strict: number;
  if (w < s.narrowBelow) strict = Math.max(0, s.narrowFromCentreline - w / 2);
  else if (w <= s.midMaxWidth) strict = w * s.midShareOfWidth;
  else strict = s.wideFromEdge;
  strict = Math.max(any, strict);
  if (cls === 'strict') return strict;
  return Math.max(strict, rule('B7').params.setback);
}

/** Side and rear distance to private land for the whole building's regime (B4 with D-032; B7 for HR). */
export function sideSetback(regime: Regime): number {
  const b4 = rule('B4').params;
  if (regime === 'LR9') return b4.upTo9;
  if (regime === 'LR23') return b4.from9To23;
  return Math.max(b4.from9To23, rule('B7').params.setback);
}

/** Clear space all round the building, by building height (B5). */
export function ringSetback(height: number): number {
  const b5 = rule('B5').params;
  return height <= b5.heightSplit ? b5.upTo15 : b5.over15;
}

/** Highest roof the regime allows (exclusive for LR23: below the high-rise height). */
export function regimeMaxHeight(regime: Regime): number {
  if (regime === 'LR9') return rule('B4').params.heightSplit;
  if (regime === 'LR23') return rule('B6').params.highRiseHeight;
  return Number.POSITIVE_INFINITY;
}

/** Floor-area bound of the regime (exclusive for low-rise: below the extra-large threshold). */
export function regimeMaxGfa(regime: Regime): number {
  return regime === 'HR' ? Number.POSITIVE_INFINITY : rule('B6').params.extraLargeArea;
}

export interface FrontageRoad {
  /** right-of-way width, m */
  w: number;
  /** length of the plot's edges tagged as this road, m */
  frontage: number;
  /** "this road continues at this width to another public road" (D-014) */
  continuesThrough: boolean;
}

/** Z7 frontage needed for a road-width tier. */
export function minFrontageFor(row: number): number {
  const rows = rule('Z7').params.byRow;
  const hit = rows.find((r) => r.row === row) ?? rows.filter((r) => r.row <= row).at(-1);
  return hit ? hit.minFrontage : 0;
}

export interface OfficeCapInput extends FrontageRoad {
  nearStation: boolean;
}

/** Largest office operating area allowed (Z4 with Z7, D-012, D-014). Above Z4.bannedAbove nothing is allowed. */
export function officeCap({ w, frontage, nearStation, continuesThrough }: OfficeCapInput): number {
  const z4 = rule('Z4').params;
  if (nearStation) return z4.bannedAbove;
  let cap = z4.tiers[0].maxArea;
  if (!continuesThrough) return cap;
  for (const t of z4.tiers.slice(1)) {
    if (w >= t.minRow && frontage >= minFrontageFor(t.minRow)) cap = t.maxArea;
  }
  return cap;
}

/** Is an office of this operating area allowed at all? */
export function officeAllowed(area: number, input: OfficeCapInput): boolean {
  return area <= rule('Z4').params.bannedAbove && area <= officeCap(input);
}

export interface OpenSpaceInput {
  type: BuildingKind;
  gfa: number;
  plotArea: number;
  largestFloor: number;
}

/** Required open space = max(OSR × floor area, land share × plot, floor share × largest floor) (Z2, B10, D-004). */
export function openSpaceReq({ type, gfa, plotArea, largestFloor }: OpenSpaceInput): number {
  const osr = rule('Z2').params.osr;
  const b10 = rule('B10').params[type === 'condo' ? 'residential' : 'other'];
  return Math.max(osr * gfa, b10.landShare * plotArea, b10.largestFloorShare * largestFloor);
}

/** Required permeable planting area (Z2, D-004: measured on the required open space). */
export function permeableReq(openSpaceRequired: number): number {
  return rule('Z2').params.permeableShare * openSpaceRequired;
}

export interface LargeForParkingInput {
  /** height from road level, m */
  height: number;
  totalArea: number;
  largestFloor: number;
}

/** "Large building" for parking (Reg 7, RESEARCH §4 row 4). */
export function isLargeForParking({ height, totalArea, largestFloor }: LargeForParkingInput): boolean {
  const lb = rule('B12').params.largeBuilding;
  return (height >= lb.tallHeight && totalArea > lb.tallArea) || totalArea > lb.area || largestFloor > lb.area;
}

export interface ParkingInput {
  type: BuildingKind;
  /** office floor area (for offices) */
  officeArea?: number;
  /** total floor area including parking floors (B12 area base, A) */
  totalArea: number;
  /** number of condo units of 60 m² or more */
  unitsGe60?: number;
  isLarge: boolean;
}

/** Required parking spaces (B12, D-011). Parts of an area unit count as a whole unit. */
export function parkingReq({ type, officeArea = 0, totalArea, unitsGe60 = 0, isLarge }: ParkingInput): number {
  const p = rule('B12').params;
  let sum = 0;
  if (type === 'condo') sum += unitsGe60 * p.condo.spacesPerUnit;
  if (type === 'office' && officeArea >= p.office.minOfficeArea) sum += Math.ceil(officeArea / p.office.areaPerSpace - 1e-9);
  if (!isLarge) return sum;
  return Math.max(sum, Math.ceil(totalArea / p.large.areaPerSpace - 1e-9));
}

/** Spaces a parking floor area provides with the design module (P1). */
export function parkingProvided(parkingArea: number): number {
  return Math.floor(parkingArea / rule('P1').params.grossAreaPerSpace + 1e-9);
}

/** Minimum allocation that fits within an office GFA and satisfies B12 on the resulting use split (D-034). */
export function officeParkingAtGfa(totalArea: number, isLarge: boolean) {
  const type = 'office';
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

/** FAR with the opt-in ข้อ 55 rainwater bonus (Z11, D-009). Below the threshold there is no bonus. */
export function farBonusRain(plotArea: number, storedVolume: number): number {
  const far = rule('Z1').params.far;
  const r = rule('Z11').params.rain;
  const threshold = plotArea / r.plotAreaPerM3;
  if (storedVolume < threshold) return far;
  const bonus = Math.min(r.maxBonus, rule('Z11').params.totalBonusCap, (r.bonusAtThreshold * storedVolume) / threshold);
  return far * (1 + bonus);
}

export interface RegimeVerdict {
  allowed: boolean;
  reason: string;
}

/** Which regimes the plot allows (B8 for HR; low-rise is always allowed). */
export function regimeAllowed(regime: Regime, roads: FrontageRoad[]): RegimeVerdict {
  if (regime !== 'HR') return { allowed: true, reason: 'low-rise is allowed on any plot' };
  const b8 = rule('B8').params.upTo30000;
  const wide = roads.filter((r) => r.w >= b8.minRow);
  if (wide.length === 0) return { allowed: false, reason: `needs a road ≥ ${b8.minRow} m` };
  const long = wide.filter((r) => r.frontage >= b8.minFrontage);
  if (long.length === 0) {
    return { allowed: false, reason: `needs ≥ ${b8.minFrontage} m of frontage on a road ≥ ${b8.minRow} m` };
  }
  if (!long.some((r) => r.continuesThrough)) {
    return { allowed: false, reason: `the road must continue at ≥ ${b8.minRow} m to another public road` };
  }
  return { allowed: true, reason: `road ≥ ${b8.minRow} m with ≥ ${b8.minFrontage} m of frontage` };
}

/** Floor-area cap for HR from road access (B8): above 30,000 m² the road must be ≥ 18 m. */
export function hrAccessGfaCap(roads: FrontageRoad[]): number {
  const p = rule('B8').params;
  const ok18 = roads.some((r) => r.w >= p.above30000.minRow && r.frontage >= p.above30000.minFrontage && r.continuesThrough);
  return ok18 ? Number.POSITIVE_INFINITY : p.upTo30000.maxArea;
}

/** Station catchment radius (Z8). */
export function stationRadius(): number {
  return rule('Z8').params.radius;
}

/** The stricter of the public-water setback (B2) and planting strip (Z9). */
export function waterSetback(widthClass: 'lt10' | 'ge10' | 'large'): number {
  const water = rule('B2').params;
  const strip = rule('Z9').params;
  if (widthClass === 'lt10') return Math.max(water.narrow, strip.l3StripNarrow);
  return Math.max(widthClass === 'large' ? water.largeWater : water.wide, strip.l3StripWide);
}
