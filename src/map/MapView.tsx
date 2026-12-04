import { useEffect, useRef } from 'react';
import './setup';
import * as maplibregl from 'maplibre-gl';
import { TerraDraw, TerraDrawPolygonMode, TerraDrawSelectMode } from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import { SITE_ORIGIN, toLonLat, type Vec2 } from '../geo/projection';
import { R1 } from '../geo/fixtures';
import { boxGeometry, createThreeLayer, meshToGeometry, type ThreeLayer } from './threeLayer';
import type { SpikeResult } from '../geo/spike';

// P0: no external basemap yet. OpenFreeMap is added in P6 after its terms are checked (D-025).
const BLANK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eef0ea' } }],
};

interface Props {
  spike: SpikeResult | null;
  onPlotChange: (ring: Vec2[]) => void;
}

export function MapView({ spike, onPlotChange }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const layerRef = useRef<ThreeLayer | null>(null);

  useEffect(() => {
    if (!el.current) return;
    const map = new maplibregl.Map({
      container: el.current,
      style: BLANK_STYLE,
      center: [SITE_ORIGIN.lon, SITE_ORIGIN.lat],
      zoom: 17,
      pitch: 55,
      bearing: -20,
      canvasContextAttributes: { antialias: true },
    });
    (window as unknown as { __map: maplibregl.Map }).__map = map;

    map.on('load', () => {
      const layer = createThreeLayer('three-envelope');
      map.addLayer(layer);
      layerRef.current = layer;
      layer.setMesh('box', boxGeometry(-60, -20, 30, 40, 45), 0xd0603a, 0.85);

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
      // Terra Draw validates coordinate precision (≤ 9 decimals, about 0.1 mm).
      const round9 = (v: number) => Math.round(v * 1e9) / 1e9;
      const ring = [...R1, R1[0]].map((p) => toLonLat(p).map(round9));
      const added = draw.addFeatures([
        {
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [ring] },
          properties: { mode: 'polygon' },
        },
      ]);
      const bad = added.find((v) => !v.valid);
      if (bad) console.warn('plot polygon rejected by Terra Draw', bad);
      draw.setMode('select');
      const emit = () => {
        const f = draw.getSnapshot().find((x) => x.geometry.type === 'Polygon');
        if (f && f.geometry.type === 'Polygon') onPlotChange(f.geometry.coordinates[0] as Vec2[]);
      };
      draw.on('change', emit);
      emit();
      (window as unknown as { __draw: TerraDraw }).__draw = draw;
    });
    return () => map.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (spike && layerRef.current) {
      layerRef.current.setMesh('spike', meshToGeometry(spike.mesh), 0x3a7bd0, 0.6);
    }
  }, [spike]);

  return <div ref={el} className="map" data-testid="map" />;
}
