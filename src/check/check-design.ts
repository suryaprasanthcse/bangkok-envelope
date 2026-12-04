import type { CrossSection, Manifold } from 'manifold-3d';
import type { Design, Floor } from '../designs/types';
import { designDefaults } from '../engine/assumptions';
import { heightPlan, planeHeight } from '../engine/height-plane';
import { frontages, nearOperatingStation, plotEdges } from '../engine/site';
import type { HeightPlan, PlotInput, SiteContext } from '../engine/types';
import type { ManifoldToplevel } from '../geo/manifold';
import { floorGeometry, footprintOf, routeCrossing, sectionCovers } from '../geo/massing';
import {
  dot,
  lineSegments,
  projectionSpan,
  ringSegments,
  segmentDistance,
  subtract,
  type Segment,
} from '../geo/polygon';
import { capsule, circle, sectionRings, withGeometry } from '../geo/sections';
import {
  farBonusRain,
  hrAccessGfaCap,
  isLargeForParking,
  officeCap,
  openSpaceReq,
  parkingProvided,
  parkingReq,
  permeableReq,
  regimeAllowed,
  regimeMaxGfa,
  regimeMaxHeight,
  ringSetback,
  roadClassFor,
  roadSetback,
  rule,
  sideSetback,
  waterSetback,
} from '../rules/helpers';
import { checkPublicWay, verifyAccess } from './public-way';
import { item, type CheckItem } from './result';

const AREA_TOLERANCE = 0.01; // BLUEPRINT §6
const HEIGHT_TOLERANCE = 0.05; // BLUEPRINT §5
const DISTANCE_TOLERANCE = 0.05; // Round offsets are polygonised to 5 cm (BLUEPRINT §5).
const FIRE_ARC_SEGMENTS = 32;
type Own = <T extends CrossSection | Manifold>(geometry: T) => T;

function heightOf(floor: Floor, roof: number): number {
  return floor.z1 + (floor.z1 === roof ? designDefaults.parapetHeight : 0);
}

function checkSpecial(
  wasm: ManifoldToplevel,
  design: Design,
  site: SiteContext,
  input: PlotInput,
  roof: number,
  own: Own,
): CheckItem[] {
  const rows: CheckItem[] = [];
  const floors = design.floors
    .filter(({ z1 }) => z1 > 0)
    .map((floor) => ({
      height: heightOf(floor, roof),
      shape: own(new wasm.CrossSection(floor.polygon, 'EvenOdd')),
    }));
  const inspectRegion = (region: CrossSection, height: number) =>
    !floors.some(
      (floor) =>
        floor.height > height + HEIGHT_TOLERANCE &&
        own(floor.shape.intersect(region)).area() > AREA_TOLERANCE,
    );
  const plot = own(new wasm.CrossSection([input.ring], 'EvenOdd'));
  if (site.taksinCenter) {
    const regions = rule('SA1')
      .params.zones.map((zone) => ({
        height: zone.maxHeight,
        shape: own(new wasm.CrossSection([circle(site.taksinCenter!, zone.outerRadius)])),
      }))
      .filter(({ shape }) => own(shape.intersect(plot)).area() > AREA_TOLERANCE);
    if (regions.length)
      rows.push(
        item(
          'taksin',
          'SA1',
          'Taksin Monument height zones',
          regions.every(({ shape, height }) => inspectRegion(shape, height)),
          roof,
          regions.map(({ height }) => height).join(' / '),
          'm',
        ),
      );
  }
  if (input.options?.riversideProvisional !== false) {
    const bank = (site.riversideBankLines ?? []).flatMap(lineSegments);
    const zones = rule('SA2')
      .params.bands.flatMap((band, index) => {
        const supplied = site.riversideBands?.filter((region) => region.index === index) ?? [];
        if (supplied.length)
          return supplied.map(({ polygon }) => ({
            cap: band.maxHeight,
            shape: own(new wasm.CrossSection(polygon, 'EvenOdd')),
          }));
        if (!bank.length) return [];
        const outer = own(
          new wasm.CrossSection(
            bank.map((segment) => capsule(segment, band.to)),
            'Positive',
          ),
        );
        const inner =
          band.from > 0
            ? own(
                new wasm.CrossSection(
                  bank.map((segment) => capsule(segment, band.from)),
                  'Positive',
                ),
              )
            : undefined;
        return [{ cap: band.maxHeight, shape: inner ? own(outer.subtract(inner)) : outer }];
      })
      .filter(({ shape }) => own(shape.intersect(plot)).area() > AREA_TOLERANCE);
    if (zones.length)
      rows.push(
        item(
          'riverside',
          'SA2',
          'Provisional riverside limits',
          zones.every(({ shape, cap }) => inspectRegion(shape, cap)),
          roof,
          zones.map(({ cap }) => cap).join(' / '),
          'm',
        ),
      );
  }
  return rows;
}

export function checkDesign(
  wasm: ManifoldToplevel,
  input: PlotInput,
  design: Design,
  site: SiteContext = {},
) {
  const { floors, regime } = design;
  const edges = plotEdges(input);
  const front = frontages(input.roads, edges);
  const accessRoads = front.map((road) => ({ ...road, frontage: road.longestSide }));
  const measured = floorGeometry(wasm, floors);
  const gfa = measured.areas.reduce((sum, area) => sum + area, 0);
  const { roof, footprint, aboveFootprint, largestFloor } = measured;
  const byUse = (use: Floor['use']) =>
    floors.reduce((sum, floor, i) => (floor.use === use ? sum + measured.areas[i] : sum), 0);
  const officeArea = byUse('office');
  const parkingArea = byUse('parking');
  const residenceArea = byUse('residential');
  const unitArea = design.unitArea ?? designDefaults.unitArea;
  const netArea = (officeArea + residenceArea) * (design.efficiency ?? designDefaults.efficiency[input.type]);
  const units = input.type === 'condo' ? Math.floor(netArea / unitArea) : 0;
  const isLarge = isLargeForParking({ height: roof, totalArea: gfa, largestFloor });
  const declaredHR = regime === 'HR';
  const b6 = rule('B6').params;
  const actualHR = roof >= b6.highRiseHeight || gfa >= b6.extraLargeArea || largestFloor >= b6.extraLargeArea;
  const minDistance = (edge: Segment, rings = footprint) =>
    Math.min(Infinity, ...rings.flatMap(ringSegments).map((piece) => segmentDistance(edge, piece)));
  const appliesHR = declaredHR || actualHR;
  const roadSegments = front.flatMap(({ rowEdges }) => rowEdges);
  const limitRegime = appliesHR ? 'HR' : regime;
  const publicWay = checkPublicWay(
    wasm,
    input,
    floors,
    aboveFootprint,
    design.frontOpenSpace,
    design.publicWayAccess,
  );
  const basePlan = heightPlan(input, site);
  const plan = heightPlan(input, site, aboveFootprint.flat());
  const items: CheckItem[] = [];

  return withGeometry((own) => {
    const plot = own(new wasm.CrossSection([input.ring], 'EvenOdd'));
    const building = own(new wasm.CrossSection(footprint, 'EvenOdd'));
    const above = own(new wasm.CrossSection(aboveFootprint, 'EvenOdd'));
    const rain = input.options?.rainwaterVolume;
    const far = rain === undefined ? rule('Z1').params.far : farBonusRain(plot.area(), rain);
    const farCap = far * plot.area();
    const requiredOpen = openSpaceReq({ type: input.type, gfa, plotArea: plot.area(), largestFloor });
    const planting = own(new wasm.CrossSection(design.planting, 'EvenOdd'));
    const fireWidth = rule('B7').params.fireLaneWidth;
    const lane = appliesHR
      ? own(own(above.offset(fireWidth, 'Round', 2, FIRE_ARC_SEGMENTS)).subtract(above))
      : undefined;
    const open = own(plot.subtract(building));
    const planted = lane ? own(open.subtract(lane)) : open;
    const route = design.fireAccess;
    const routeGround =
      route && route.width > 0
        ? own(
            new wasm.CrossSection(
              [routeCrossing({ a: route.start, b: route.end }, route.width).ring],
              'EvenOdd',
            ),
          )
        : undefined;
    const plantingAllowed = routeGround ? own(planted.subtract(routeGround)) : planted;
    const parkingRequired = parkingReq({
      type: input.type,
      totalArea: gfa,
      officeArea,
      isLarge,
      unitsGe60: unitArea >= rule('B12').params.condo.minUnitArea ? units : 0,
    });
    const parkingAllocated = parkingProvided(parkingArea);
    items.push(
      item(
        'use',
        input.type === 'office' ? 'Z4' : 'Z3',
        'Permitted use',
        input.type === design.type &&
          (input.type === 'office'
            ? residenceArea === 0 && officeArea > 0
            : officeArea === 0 && residenceArea > 0),
        design.type,
        input.type,
      ),
      item(
        'far',
        'Z1',
        'Total floor area including parking',
        gfa <= farCap + AREA_TOLERANCE,
        gfa,
        farCap,
        'm²',
        'Parking counts toward floor area under the inferred B13 treatment.',
      ),
      item(
        'floor-areas',
        'B11',
        'Floor uses add up without overlap',
        Math.abs(gfa - measured.areaByLevel) <= AREA_TOLERANCE && floors.every(({ z0, z1 }) => z1 > z0),
        gfa,
        measured.areaByLevel,
        'm²',
      ),
      item(
        'plot',
        'Z1',
        'Building within plot',
        sectionCovers(plot, building),
        measured.coverage,
        plot.area(),
        'm²',
      ),
      item(
        'open-space',
        'Z2',
        'Uncovered open space',
        open.area() + AREA_TOLERANCE >= requiredOpen,
        open.area(),
        requiredOpen,
        'm²',
      ),
      item(
        'planting',
        'Z2',
        'Permeable planting outside fire access',
        planting.area() + AREA_TOLERANCE >= permeableReq(requiredOpen) &&
          sectionCovers(plantingAllowed, planting),
        planting.area(),
        permeableReq(requiredOpen),
        'm²',
      ),
      item(
        'parking',
        'B12',
        'Allocated parking spaces',
        parkingAllocated >= parkingRequired,
        parkingAllocated,
        parkingRequired,
        'spaces',
        'Calculated from parking area using the D-011 concept module.',
      ),
    );
    if (input.type === 'office') {
      const roads = front.length ? front : [{ w: 0, frontage: 0, continuesThrough: false }];
      const nearStation = nearOperatingStation(edges, site);
      const cap = Math.max(...roads.map((road) => officeCap({ ...road, nearStation })));
      items.push(
        item(
          'office-tier',
          'Z4',
          'Office operating area including parking',
          gfa <= cap + AREA_TOLERANCE,
          gfa,
          cap,
          'm²',
          nearStation ? 'Operating station exception (Z8).' : 'Road tier and frontage (Z7).',
        ),
      );
    }
    const roadClearances = front.flatMap((f) =>
      f.rowEdges.map((edge) => ({
        measured: minDistance(edge),
        required: Math.max(roadSetback(f.w, roadClassFor(limitRegime)), ringSetback(roof)),
      })),
    );
    items.push(
      item(
        'road-setback',
        'B1',
        'Road-side building line',
        roadClearances.length
          ? roadClearances.every(({ measured, required }) => measured + DISTANCE_TOLERANCE >= required)
          : 'not checked',
        roadClearances.length ? Math.min(...roadClearances.map(({ measured }) => measured)) : '—',
        roadClearances.length ? Math.min(...roadClearances.map(({ required }) => required)) : '—',
        'm',
        !roadClearances.length ? 'No surveyed or tagged road frontage.' : undefined,
      ),
    );
    const side = edges.filter(({ tag }) => tag.kind !== 'road');
    const sideNeeded = Math.max(sideSetback(limitRegime), ringSetback(roof));
    const sideDistance = Math.min(Infinity, ...side.map((edge) => minDistance(edge)));
    if (side.length)
      items.push(
        item(
          'side-setback',
          'B4',
          'Side and rear setbacks',
          sideDistance + DISTANCE_TOLERANCE >= sideNeeded,
          sideDistance,
          sideNeeded,
          'm',
        ),
      );
    const water = side.flatMap((edge) =>
      edge.tag.kind === 'water'
        ? [{ provided: minDistance(edge), required: waterSetback(edge.tag.widthClass) }]
        : [],
    );
    if (water.length)
      items.push(
        item(
          'water-setback',
          'B2',
          'Waterfront no-build setback',
          water.every(({ provided, required }) => provided + DISTANCE_TOLERANCE >= required),
          Math.min(...water.map(({ provided }) => provided)),
          Math.min(...water.map(({ required }) => required)),
          'm',
        ),
      );
    const plantingStrips = front.filter(({ road }) => road.l2Listed).flatMap(({ rowEdges }) => rowEdges);
    if (plantingStrips.length) {
      const min = Math.min(...plantingStrips.map((edge) => minDistance(edge)));
      const needed = rule('Z9').params.l2Strip;
      items.push(
        item(
          'road-planting-strip',
          'Z9',
          'Listed roadside planting strip',
          min + DISTANCE_TOLERANCE >= needed,
          min,
          needed,
          'm',
        ),
      );
    }
    if (site.plannedRightsOfWay?.length || front.some(({ road }) => road.plannedRowLine?.length)) {
      const planned = (site.plannedRightsOfWay ?? []).some((polygon) => {
        const section = own(new wasm.CrossSection(polygon, 'EvenOdd'));
        return own(section.intersect(building)).area() > AREA_TOLERANCE;
      });
      const wrongSide = front.some(
        ({ road, rowEdges }) =>
          road.plannedRowLine?.length &&
          rowEdges.some((edge) =>
            footprint.flat().some((point) => dot(subtract(point, edge.a), edge.inward) < -DISTANCE_TOLERANCE),
          ),
      );
      items.push(
        item(
          'planned-row',
          'Z10',
          'Planned road right of way',
          !planned && !wrongSide,
          planned || wrongSide ? 'overlap' : 'clear',
          'outside planned roadway',
        ),
      );
    }
    const maximumOverrun = plan.planes.length
      ? Math.max(
          0,
          ...floors
            .filter(({ z1 }) => z1 > 0)
            .flatMap((floor) =>
              floor.polygon
                .flat()
                .flatMap((point) =>
                  plan.planes.map((plane) => heightOf(floor, roof) - planeHeight(plane, point)),
                ),
            ),
        )
      : null;
    items.push(
      item(
        'height-plane',
        'B3',
        'Road height plane',
        maximumOverrun === null ? 'not checked' : maximumOverrun <= HEIGHT_TOLERANCE,
        maximumOverrun ?? '—',
        0,
        'm over plane',
        maximumOverrun === null ? 'No governing road line was supplied.' : undefined,
      ),
    );
    const lengthCheck = basePlan.lengthCheck;
    if (lengthCheck) {
      const length = Math.max(...lengthCheck.axes.map((axis) => projectionSpan(aboveFootprint.flat(), axis)));
      items.push(
        item(
          'corner-length',
          'B3',
          'Wider-road height-plane condition',
          length <= lengthCheck.max + HEIGHT_TOLERANCE,
          length,
          lengthCheck.max,
          'm',
          plan.case === 'minimum' ? 'The checker applied the minimum of the frontage planes.' : undefined,
        ),
      );
    }
    const heightCap = regimeMaxHeight(regime);
    const areaCap = regimeMaxGfa(regime);
    const lowRiseFits = (regime === 'LR9' ? roof <= heightCap : roof < heightCap) && gfa < areaCap;
    items.push(
      item(
        'regime',
        'B6',
        'Roof deck and floor-area regime',
        declaredHR || lowRiseFits,
        `${roof.toFixed(2)} m roof deck · ${gfa.toFixed(2)} m²`,
        declaredHR ? 'High-rise / extra-large envelope' : `${heightCap} m · < ${areaCap} m²`,
      ),
    );
    if (appliesHR && lane) {
      const distance = Math.min(...[...side, ...roadSegments].map((edge) => minDistance(edge)));
      const passRing =
        distance + DISTANCE_TOLERANCE >= rule('B7').params.setback && sectionCovers(plot, lane);
      const accessVerdict = regimeAllowed('HR', accessRoads);
      const area = hrAccessGfaCap(accessRoads);
      const highFar = rule('B9').params.far * plot.area();
      items.push(
        item(
          'high-rise-ring',
          'B7',
          'High-rise setback and clear fire lane',
          passRing,
          distance,
          fireWidth,
          'm',
        ),
        item(
          'high-rise-road',
          'B8',
          'High-rise road width and frontage',
          accessVerdict.allowed && gfa <= area + AREA_TOLERANCE,
          accessVerdict.reason,
          'qualifying public road',
        ),
        item(
          'high-rise-far',
          'B9',
          'High-rise floor-area ratio',
          gfa <= highFar + AREA_TOLERANCE,
          gfa,
          highFar,
          'm²',
        ),
      );
      const width = rule('B17').params.width;
      if (!route)
        items.push(
          item(
            'fire-access',
            'B17',
            'Fire access strip',
            'not checked',
            '—',
            width,
            'm',
            'No continuous fire access strip was supplied.',
          ),
        );
      else {
        const ground = sectionRings(
          footprintOf(
            wasm,
            floors.filter(({ z0, z1 }) => z0 <= 0 && z1 > 0),
            own,
          ),
        );
        const verify = verifyAccess(wasm, input, front, floors, route, ground, width, 0, true);
        items.push(
          item(
            'fire-access',
            'B17',
            'Fire access strip',
            verify.pass,
            route.width,
            width,
            'm',
            verify.reason,
          ),
        );
      }
    }
    items.push(publicWay.frontage);
    for (const row of [publicWay.openSpace, publicWay.access, publicWay.rearWalkway])
      if (row) items.push(row);
    items.push(...checkSpecial(wasm, design, site, input, roof, own));
    if (input.type === 'condo') {
      const { minUnitArea } = rule('B14').params;
      items.push(
        item(
          'unit-size',
          'B14',
          'Minimum concept unit area',
          units > 0 && unitArea >= minUnitArea,
          unitArea,
          minUnitArea,
          'm²',
          'Based on the concept unit mix and net area.',
        ),
      );
      const eia = rule('EIA1').params;
      items.push(
        item(
          'eia',
          'EIA1',
          'Environmental assessment flag',
          'info',
          units >= eia.units || netArea >= eia.usableArea ? 'Triggered' : 'Below thresholds',
          `≥ ${eia.units} units or ≥ ${eia.usableArea} m² usable area`,
        ),
      );
    } else {
      items.push(
        item(
          'eia',
          'EIA2',
          'Environmental assessment flag',
          'info',
          actualHR ? 'Triggered' : 'Below thresholds',
          'High-rise or extra-large',
        ),
      );
    }
    return { items, heightPlan: plan satisfies HeightPlan };
  });
}
