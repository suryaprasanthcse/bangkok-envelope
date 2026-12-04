import type { MeshOptions } from 'manifold-3d';
import type { Vec2 } from '../geo/projection';
import type { BuildingKind, Regime } from '../rules/helpers';
import type { RuleId } from '../rules/types';
import type { DesignOptions } from './assumptions';

export type EdgeTag =
  | { kind: 'private' }
  | { kind: 'road'; roadId: string }
  | { kind: 'water'; widthClass: 'lt10' | 'ge10' | 'large' };

export interface Road {
  id: string;
  name: string;
  rowWidth: number | null;
  continuesThrough: boolean;
  l2Listed: boolean;
  /** The replacement near ROW line, ordered in either direction (D-005). */
  plannedRowLine?: Vec2[];
}

export interface PlotInput {
  ring: Vec2[];
  edges: EdgeTag[];
  roads: Road[];
  type: BuildingKind;
  options?: {
    regime?: Regime | 'auto';
    rainwaterVolume?: number;
    riversideProvisional?: boolean;
    floorHeight?: number;
    design?: DesignOptions;
  };
}

/** A polygon's rings, including any holes. All coordinates are local metres. */
export type Polygon = Vec2[][];

export type Platform =
  { kind: 'point'; location: Vec2 } | { kind: 'line'; line: Vec2[] } | { kind: 'polygon'; rings: Polygon };

export interface SiteContext {
  zones?: { code: string; polygons: Polygon[] }[];
  warningAreas?: {
    id: string;
    name: string;
    kind: 'riverside' | 'taksin' | 'krung-thonburi' | 'unread';
    zone?: number;
    polygons: Polygon[];
  }[];
  plannedRightsOfWay?: Polygon[];
  stations?: { operating: boolean; location: Vec2; platforms?: Platform[] }[];
  /** Pre-extracted riverside bands indexed in the same order as SA2. */
  riversideBands?: { index: number; polygon: Polygon }[];
  /** Use when the bank is supplied directly, as in the synthetic A8 fixture. */
  riversideBankLines?: Vec2[][];
  taksinCenter?: Vec2;
  /** Surveyed road edge and access for BKK clause 49 (D-006 case 4). */
  wideRoads?: { id: string; rowWidth: number; accessWidth: number; nearRowLine: Vec2[] }[];
}

export interface HeightPlane {
  roadId: string;
  /** z ≤ gradient · [x, y] + intercept */
  gradient: Vec2;
  intercept: number;
}

export interface HeightPlan {
  case: 'none' | 'single' | 'corner' | 'facing' | 'wide' | 'minimum';
  planes: HeightPlane[];
  lengthCheck?: { roadId: string; axes: Vec2[]; max: number };
}

export type StepId = 'E0' | CutId | 'E7' | 'E8';
export type CutId = 'E1' | 'E2' | 'E3' | 'E4' | 'E5' | 'E6';

export interface Step {
  id: StepId;
  title: string;
  ruleIds: RuleId[];
  status: 'V' | 'I' | 'A';
  note: string;
  mesh: MeshOptions;
  footprint: Polygon;
  footprintArea: number;
  heightMax: number;
  volume: number;
  removedArea: number;
  removedVolume: number;
  heightPlan?: HeightPlan;
}

export interface Limits {
  /** FAR applied (Z1, with the opt-in Z11 bonus when chosen); gfaMax = far × plotArea when FAR binds */
  far: number;
  gfaMax: number;
  gfaBinding: 'FAR' | 'office tier' | 'extra-large threshold' | 'road access' | 'high-rise FAR';
  gfaRule: RuleId;
  coverageMax: number;
  openSpaceReq: number;
  heightMax: number;
  /** B12 requirement for the preliminary use split at this floor-area cap. */
  parkingRequired: number;
  /** Bays reserved by the preliminary programme. Layouts recalculate this from parking floor area. */
  parkingAllocated: number;
}

export interface EnvelopeSlice {
  z: number;
  area: number;
  polygons: Polygon;
}

export interface PhaseAEnvelope {
  regime: Regime;
  steps: Step[];
  allowed: boolean;
  reason: string;
}

export interface RegimeEnvelope extends PhaseAEnvelope {
  limits: Limits;
  slices: EnvelopeSlice[];
  achievableGfa: number;
  farFillHeight: number | null;
  coverageBand: Polygon;
}

export interface EnvelopeResult {
  plotArea: number;
  nearStation: boolean;
  regimes: Record<Regime, RegimeEnvelope>;
  regimesAllowed: Regime[];
  regimeReasons: Record<Regime, string>;
  selectedRegime: Regime;
  limits: Limits;
}

export interface EngineOptions {
  phase?: 'A' | 'B';
  enabledCuts?: readonly CutId[];
  /** Apply the D-006 dimensional condition to a particular building. */
  buildingFootprint?: readonly Vec2[];
}
