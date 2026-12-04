import type { BuildingKind } from '../rules/helpers';

export interface DesignOptions {
  efficiency?: number;
  unitArea?: number;
  parkingFloorHeight?: number;
  lobbyHeight?: number;
  towerPlateTarget?: number;
}

// Concept assumptions from D-011, D-022 and BLUEPRINT §6.
export const designDefaults = {
  efficiency: { condo: 0.75, office: 0.8 } satisfies Record<BuildingKind, number>,
  unitArea: 35,
  parkingFloorHeight: 3.0,
  lobbyHeight: 4.5,
  parapetHeight: 1.2,
  towerMinPlate: 450,
  towerMaxPlate: 1200,
  towerMinDepth: 12,
  maxBasements: 3,
};

/**
 * Plausibility bounds for user inputs (D-041). Not legal numbers: a road right-of-way outside this range is
 * almost certainly a typing error, so the engine refuses to compute an envelope and the UI shows why.
 */
export const inputBounds = {
  rowWidth: { min: 1, max: 100 },
};

/** Null when the ROW width is usable; otherwise the message to show (no envelope is computed). */
export function rowWidthProblem(name: string, w: number | null): string | null {
  if (w === null || !Number.isFinite(w)) return `Enter a ROW width for ${name}`;
  const { min, max } = inputBounds.rowWidth;
  if (w < min || w > max)
    return `ROW width for ${name} must be between ${min} and ${max} m (entered ${w} m). No envelope is computed until it is corrected.`;
  return null;
}
