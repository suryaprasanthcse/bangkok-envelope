import { useEffect, useState } from 'react';
import { MapView } from './map/MapView';
import { runWorkerSpike } from './worker/client';
import type { SpikeResult } from './geo/spike';
import { toLocal, type Vec2 } from './geo/projection';
import { ringArea } from './geo/polygon';

export function App() {
  const [spike, setSpike] = useState<SpikeResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [plotArea, setPlotArea] = useState<number | null>(null);

  useEffect(() => {
    runWorkerSpike().then((r) => {
      if (r.ok) {
        setSpike(r.result);
        (window as unknown as { __spike: SpikeResult }).__spike = r.result;
      } else setError(r.error);
    });
  }, []);

  const onPlotChange = (ring: Vec2[]) => {
    const local = ring.slice(0, -1).map((p) => toLocal(p));
    setPlotArea(ringArea(local));
  };

  return (
    <div className="app">
      <MapView spike={spike} onPlotChange={onPlotChange} />
      <aside className="panel">
        <h1>Bangkok ย.8 envelope (P0 skeleton)</h1>
        <dl>
          <dt>Plot area</dt>
          <dd data-testid="plot-area">{plotArea === null ? '…' : `${plotArea.toFixed(1)} m²`}</dd>
          <dt>Worker</dt>
          <dd data-testid="worker-status">{error ? `error: ${error}` : spike ? 'ready' : 'loading…'}</dd>
          {spike && (
            <>
              <dt>R1 inset slice</dt>
              <dd data-testid="spike-r1">{spike.r1InsetSliceArea.toFixed(2)} m²</dd>
              <dt>L1 inset slice</dt>
              <dd data-testid="spike-l1">{spike.l1InsetSliceArea.toFixed(2)} m²</dd>
              <dt>Plane h(20, 6)</dt>
              <dd data-testid="spike-h1">{spike.r1PlaneHeightAt20_6.toFixed(2)} m</dd>
              <dt>Plane h(20, 44)</dt>
              <dd data-testid="spike-h2">{spike.r1PlaneHeightAt20_44.toFixed(2)} m</dd>
            </>
          )}
        </dl>
      </aside>
    </div>
  );
}
