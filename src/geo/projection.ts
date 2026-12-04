// Local transverse Mercator centred on the demo site (D-019).
// All geometry is in metres in this frame; lon/lat only at the map edge.
import proj4 from 'proj4';

export type Vec2 = [number, number];

/** Site origin: centre of the Khlong San research box (RESEARCH §5). */
export const SITE_ORIGIN = { lon: 100.505, lat: 13.7235 } as const;

const LOCAL_DEF = `+proj=tmerc +lat_0=${SITE_ORIGIN.lat} +lon_0=${SITE_ORIGIN.lon} +k=1 +x_0=0 +y_0=0 +ellps=WGS84 +units=m +no_defs`;
const converter = proj4('EPSG:4326', LOCAL_DEF);

/** [lon, lat] → local metres [x (east), y (north)]. */
export function toLocal(lonLat: Vec2): Vec2 {
  const [x, y] = converter.forward(lonLat);
  return [x, y];
}

/** local metres [x, y] → [lon, lat]. */
export function toLonLat(xy: Vec2): Vec2 {
  const [lon, lat] = converter.inverse(xy);
  return [lon, lat];
}
