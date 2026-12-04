import type { Polygon } from '../engine/types';
import type { Vec2 } from '../geo/projection';
import type { BuildingKind, Regime } from '../rules/helpers';
export type { DesignOptions } from '../engine/assumptions';

export type FloorUse = 'residential' | 'office' | 'parking' | 'lobby' | 'amenity';

/** Each record is a use area within a level. Areas are computed from the rings. */
export interface Floor {
  level: number;
  z0: number;
  z1: number;
  use: FloorUse;
  polygon: Polygon;
}

/** A straight, full-width concept route from the public road to its destination. */
export interface AccessStrip {
  roadId: string;
  start: Vec2;
  end: Vec2;
  width: number;
}

export interface Design {
  id: 'G1' | 'G2' | 'G3' | 'G4' | 'G2-compact' | 'G4-compact';
  name: string;
  type: BuildingKind;
  regime: Regime;
  floors: Floor[];
  planting: Polygon;
  frontOpenSpace?: Polygon;
  publicWayAccess?: AccessStrip;
  fireAccess?: AccessStrip;
  unitArea?: number;
  efficiency?: number;
}

/** A concept that is not shown: it does not fit the envelope or its independent checklist fails. */
export interface DesignIssue {
  id: Design['id'];
  name: string;
  /** Lower-case fragment, shown after "<name>: not shown, ". */
  reason: string;
}
