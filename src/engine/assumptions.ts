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
