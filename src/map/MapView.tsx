import { useEffect, useRef } from 'react';
import './setup';
import * as maplibregl from 'maplibre-gl';
import { TerraDraw, TerraDrawPolygonMode, TerraDrawSelectMode } from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import type { Step } from '../engine/types';
import { openRing } from '../geo/polygon';
import { toLocal, toLonLat, type Vec2 } from '../geo/projection';
import type { RenderedDesign } from '../worker/protocol';
import { buildingsNear, type SiteData } from './site-data';
import { createThreeLayer, type ThreeLayer } from './threeLayer';
import { addOpenFreeMap, mapRequest } from './openfreemap';

const ENVELOPE_COLORS = [
  0x80b9ba, 0xa4755d, 0xc88f46, 0x55a194, 0xd6a053, 0x266982, 0xad4a51, 0x428c87, 0x13646a,
];
type FeatureId = Parameters<TerraDraw['selectFeature']>[0];

interface Props {
  data: SiteData;
  ring: Vec2[];
  step?: Step;
  concept?: RenderedDesign;
  showAreas: boolean;
  mode: 'select' | 'polygon';
  onPlotChange: (ring: Vec2[], replaced: boolean) => void;
  onMapError: (message: string) => void;
}

function siteStyle(data: SiteData, center: Vec2): maplibregl.StyleSpecification {
  return {
    version: 8,
    sources: {
      context: {
        type: 'geojson',
        data: buildingsNear(data.buildings, center),
        attribution: '© OpenStreetMap contributors',
      },
      roads: { type: 'geojson', data: data.roads },
      water: { type: 'geojson', data: data.water },
      stations: { type: 'geojson', data: data.stations },
      ordinances: {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: data.specialAreas.features.filter(
            ({ geometry, properties }) =>
              geometry &&
              (['riverside', 'taksin'].includes(String(properties.kind)) || properties.code === '6.23'),
          ),
        },
        attribution: 'Special areas © Bangkok Metropolitan Administration',
      },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': '#efede4' } },
      {
        id: 'water',
        type: 'fill',
        source: 'water',
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: { 'fill-color': '#bacfd4' },
      },
      {
        id: 'riverbank',
        type: 'line',
        source: 'water',
        filter: ['==', ['geometry-type'], 'LineString'],
        paint: { 'line-color': '#8daeb9', 'line-width': 1.2 },
      },
      {
        id: 'roads',
        type: 'line',
        source: 'roads',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#fdfbf6',
          'line-width': ['case', ['>', ['coalesce', ['get', 'rowWidth'], 0], 15], 5, 2],
        },
      },
      {
        id: 'ordinance-areas',
        type: 'fill',
        source: 'ordinances',
        layout: { visibility: 'none' },
        paint: {
          'fill-color': ['match', ['get', 'kind'], 'riverside', '#b6394a', 'taksin', '#7646a5', '#a7741b'],
          'fill-opacity': 0.3,
        },
      },
      {
        id: 'context-buildings',
        type: 'fill-extrusion',
        source: 'context',
        paint: {
          'fill-extrusion-color': ['case', ['==', ['get', 'est'], true], '#d6d0c1', '#a3afa7'],
          'fill-extrusion-height': ['get', 'h'],
          'fill-extrusion-opacity': 0.9,
        },
      },
      {
        id: 'stations',
        type: 'circle',
        source: 'stations',
        filter: ['all', ['==', ['geometry-type'], 'Point'], ['==', ['get', 'operating'], true]],
        paint: {
          'circle-color': '#42737f',
          'circle-radius': 4,
          'circle-stroke-color': '#fcfbf6',
          'circle-stroke-width': 1,
        },
      },
    ],
  };
}

function centerOf(ring: Vec2[]): Vec2 {
  return toLonLat(
    ring.reduce<Vec2>(([x, y], [px, py]) => [x + px / ring.length, y + py / ring.length], [0, 0]),
  );
}

function displayedPolygon(ring: Vec2[]) {
  const round = (v: number) => Math.round(v * 1e9) / 1e9;
  const coordinates = [...ring, ring[0]].map((p) => toLonLat(p).map(round));
  return { type: 'Polygon' as const, coordinates: [coordinates] };
}

function show(layer: ThreeLayer, step?: Step, concept?: RenderedDesign) {
  const index = step ? Number(step.id.substring(1)) : 8;
  layer.setMesh('envelope', step?.mesh, ENVELOPE_COLORS[index], concept ? 0.15 : 0.64);
  layer.setMesh('design', concept?.mesh, 0xce7046, 0.88);
}

declare global {
  interface Window {
    __map?: maplibregl.Map;
    __draw?: TerraDraw;
  }
}

export function MapView(props: Props) {
  const el = useRef<HTMLDivElement>(null);
  const current = useRef(props);
  current.current = props;
  const drawRef = useRef<TerraDraw | null>(null);
  const layerRef = useRef<ThreeLayer | null>(null);
  const polygon = useRef<FeatureId | undefined>(undefined);
  const appliedRing = useRef<Vec2[] | undefined>(undefined);
  const syncing = useRef(false);
  const { data, ring, step, concept, mode, showAreas } = props;

  useEffect(() => {
    if (!el.current) return;
    const center = centerOf(current.current.ring);
    let map: maplibregl.Map;
    const element = el.current;
    let stopBasemap: (() => void) | undefined;
    try {
      map = new maplibregl.Map({
        container: el.current,
        style: siteStyle(data, center),
        center,
        zoom: 16.9,
        pitch: 48,
        bearing: 75,
        pixelRatio: Math.min(devicePixelRatio, 1.5),
        canvasContextAttributes: { antialias: true },
        transformRequest: mapRequest,
      });
    } catch {
      current.current.onMapError('The 3D map needs WebGL2. Calculations are still available.');
      return;
    }
    window.__map = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-left');
    map.on('load', () => {
      const layer = createThreeLayer('three-envelope');
      map.addLayer(layer);
      layerRef.current = layer;
      let contextCenter = center;
      map.on('moveend', () => {
        const { lng, lat } = map.getCenter();
        if (Math.hypot(lng - contextCenter[0], lat - contextCenter[1]) < 0.002) return;
        contextCenter = [lng, lat];
        map
          .getSource<maplibregl.GeoJSONSource>('context')
          ?.setData(buildingsNear(data.buildings, contextCenter));
      });
      map.setLayoutProperty('ordinance-areas', 'visibility', current.current.showAreas ? 'visible' : 'none');
      show(layer, current.current.step, current.current.concept);
      const draw = new TerraDraw({
        adapter: new TerraDrawMapLibreGLAdapter({ map }),
        modes: [
          new TerraDrawPolygonMode(),
          new TerraDrawSelectMode({
            flags: {
              polygon: {
                feature: {
                  draggable: true,
                  coordinates: { midpoints: true, draggable: true, deletable: true },
                },
              },
            },
          }),
        ],
      });
      draw.start();
      drawRef.current = draw;
      window.__draw = draw;
      const initial = current.current.ring;
      polygon.current = draw.addFeatures([
        { type: 'Feature', geometry: displayedPolygon(initial), properties: { mode: 'polygon' } },
      ])[0].id;
      appliedRing.current = initial;
      const initialMode = current.current.mode;
      draw.setMode(initialMode);
      if (initialMode === 'select' && polygon.current !== undefined) draw.selectFeature(polygon.current);
      element.dataset.drawReady = 'true';
      const emit = (id: FeatureId, replaced: boolean) => {
        const feature = draw.getSnapshot().find((shape) => shape.id === id);
        if (feature?.geometry.type !== 'Polygon') return;
        const newRing = [...openRing(feature.geometry.coordinates[0].map(([x, y]) => toLocal([x, y])))];
        if (newRing.length < 3) return;
        appliedRing.current = newRing;
        current.current.onPlotChange(newRing, replaced);
      };
      draw.on('change', (ids, type) => {
        const active = polygon.current;
        if (!syncing.current && type === 'update' && active !== undefined && ids.includes(active))
          emit(active, false);
      });
      draw.on('finish', (id) => {
        if (syncing.current || current.current.mode !== 'polygon' || id === polygon.current) return;
        syncing.current = true;
        if (polygon.current !== undefined) draw.removeFeatures([polygon.current]);
        polygon.current = id;
        emit(id, true);
        syncing.current = false;
      });
      stopBasemap = addOpenFreeMap(map, (state) => {
        element.dataset.basemap = state;
      });
    });
    return () => {
      stopBasemap?.();
      drawRef.current?.stop();
      drawRef.current = null;
      layerRef.current = null;
      delete window.__map;
      delete window.__draw;
      map.remove();
    };
  }, [data]);

  useEffect(() => {
    if (layerRef.current) show(layerRef.current, step, concept);
  }, [step, concept]);

  useEffect(() => {
    const map = window.__map;
    if (map?.getLayer('ordinance-areas'))
      map.setLayoutProperty('ordinance-areas', 'visibility', showAreas ? 'visible' : 'none');
  }, [showAreas]);

  useEffect(() => {
    const draw = drawRef.current;
    if (!draw || polygon.current === undefined || appliedRing.current === ring) return;
    syncing.current = true;
    draw.updateFeatureGeometry(polygon.current, displayedPolygon(ring));
    appliedRing.current = ring;
    syncing.current = false;
  }, [ring]);

  useEffect(() => {
    const draw = drawRef.current;
    if (!draw) return;
    draw.setMode(mode);
    if (mode === 'select' && polygon.current !== undefined) draw.selectFeature(polygon.current);
  }, [mode]);

  return <div ref={el} className="map" data-testid="map" data-basemap="local" />;
}
