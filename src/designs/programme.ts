import { designDefaults } from '../engine/assumptions';
import type { PlotInput } from '../engine/types';
import type { ManifoldToplevel } from '../geo/manifold';
import { floorGeometry } from '../geo/massing';
import { areaForLimits, ringArea } from '../geo/polygon';
import {
  isLargeForParking,
  officeParkingAtGfa,
  openSpaceReq,
  parkingProvided,
  parkingReq,
  rule,
  type BuildingKind,
} from '../rules/helpers';
import type { Design, FloorUse } from './types';

export function programmeParking(
  type: BuildingKind,
  gfa: number,
  height: number,
  largestFloor: number,
  unitArea: number,
  efficiency: number,
) {
  const isLarge = isLargeForParking({ height, totalArea: gfa, largestFloor });
  if (type === 'office') return officeParkingAtGfa(gfa, isLarge).parkingAllocated;
  const unitsGe60 =
    unitArea >= rule('B12').params.condo.minUnitArea ? Math.floor((gfa * efficiency) / unitArea) : 0;
  return parkingReq({ type, totalArea: gfa, isLarge, unitsGe60 });
}

export function designTotals(wasm: ManifoldToplevel, input: PlotInput, design: Design) {
  const measured = floorGeometry(wasm, design.floors);
  const byUse: Record<FloorUse, number> = { residential: 0, office: 0, parking: 0, lobby: 0, amenity: 0 };
  design.floors.forEach((floor, i) => {
    byUse[floor.use] += measured.areas[i];
  });
  const gfa = measured.areas.reduce((sum, area) => sum + area, 0);
  const plotArea = areaForLimits(ringArea(input.ring));
  const netArea =
    (byUse.residential + byUse.office) * (design.efficiency ?? designDefaults.efficiency[input.type]);
  const unitArea = design.unitArea ?? designDefaults.unitArea;
  const units = input.type === 'condo' ? Math.floor(netArea / unitArea) : 0;
  return {
    gfa,
    byUse,
    netArea,
    units,
    plotArea,
    floorAreas: measured.areas,
    coverage: measured.coverage,
    openSpace: plotArea - measured.coverage,
    openSpaceRequired: openSpaceReq({ type: input.type, gfa, plotArea, largestFloor: measured.largestFloor }),
    parkingRequired: parkingReq({
      type: input.type,
      totalArea: gfa,
      officeArea: byUse.office,
      unitsGe60: unitArea >= rule('B12').params.condo.minUnitArea ? units : 0,
      isLarge: isLargeForParking({
        height: measured.roof,
        totalArea: gfa,
        largestFloor: measured.largestFloor,
      }),
    }),
    parkingAllocated: parkingProvided(byUse.parking),
    roof: measured.roof,
    storeys: measured.storeys,
  };
}
