import type { ManifoldToplevel } from '../geo/manifold';
import { withGeometry } from '../geo/sections';
import { officeCap } from '../rules/helpers';
import { frontages, plotEdges } from './site';
import type { PlotInput, SiteContext } from './types';

export function inspectSite(
  wasm: ManifoldToplevel,
  input: PlotInput,
  site: SiteContext,
  nearStation: boolean,
) {
  return withGeometry((own) => {
    const { CrossSection } = wasm;
    const plot = own(new CrossSection([input.ring], 'EvenOdd'));
    const relevant = (polygons: NonNullable<SiteContext['zones']>[number]['polygons']) =>
      polygons.flatMap((polygon) => {
        const shape = own(new CrossSection(polygon, 'EvenOdd'));
        const overlap = own(plot.intersect(shape));
        return overlap.area() > 0.01 ? [overlap] : [];
      });
    const subAreas: string[] = [];
    const covered = (site.zones ?? []).flatMap(({ code, polygons }) => {
      const pieces = relevant(polygons);
      if (pieces.length) subAreas.push(code);
      return pieces;
    });
    const coveredArea = covered.length ? own(CrossSection.union(covered)).area() : 0;
    const warnings = (site.warningAreas ?? []).flatMap(({ polygons, ...warning }) =>
      relevant(polygons).length ? [warning] : [],
    );
    const roads = frontages(input.roads, plotEdges(input));
    const tierRoads = roads.length ? roads : [{ w: 0, frontage: 0, continuesThrough: false }];
    return {
      subAreas,
      outsideZone: site.zones ? plot.area() - coveredArea > 0.01 : null,
      warnings,
      officeTier:
        input.type === 'office'
          ? Math.max(...tierRoads.map((road) => officeCap({ ...road, nearStation })))
          : null,
    };
  });
}
