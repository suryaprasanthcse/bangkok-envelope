import { useEffect, useState } from 'react';
import type { EdgeTag, PlotInput, Road, SiteContext } from './engine/types';
import { pointSegmentDistance, ringSegments } from './geo/polygon';
import { toLonLat, type Vec2 } from './geo/projection';
import type { SpikeResult } from './geo/spike';
import { MapView } from './map/MapView';
import { PlanView } from './map/PlanView';
import { detectEdge, fixturePlot, loadSiteData, type SiteData } from './map/site-data';
import { REGIMES } from './rules/helpers';
import { useEnvelopeWorker } from './worker/client';
import type { FullResult } from './worker/protocol';

const FIXTURE_SITE: SiteContext = {};
const EDIT_ALIGNMENT_TOLERANCE = 0.25;
const FIXTURE_NAME = new URLSearchParams(location.hash.slice(1)).get('fixture');

declare global {
  interface Window {
    __spike?: SpikeResult;
    __envelopeFixture?: {
      load: (fixture: 'R1' | 'L1', width?: number) => void;
      result: () => FullResult | undefined;
      projectVertex: (index: number, dx?: number, dy?: number) => { x: number; y: number } | undefined;
      setVertex: (index: number, point: Vec2) => void;
      ring: () => Vec2[];
    };
  }
}

function withEditedRing(input: PlotInput, data: SiteData, ring: Vec2[], replaced: boolean): PlotInput {
  if (!replaced && ring.length === input.ring.length) return { ...input, ring };
  const previous = ringSegments(input.ring);
  const roads = new Map(input.roads.map((road) => [road.id, road]));
  const edges = ringSegments(ring).map((edge) => {
    if (!replaced) {
      const prior = previous.findIndex(
        (line) =>
          pointSegmentDistance(edge.a, line) < EDIT_ALIGNMENT_TOLERANCE &&
          pointSegmentDistance(edge.b, line) < EDIT_ALIGNMENT_TOLERANCE,
      );
      if (prior >= 0) return input.edges[prior];
    }
    const match = detectEdge(data, edge);
    if (match.road && !roads.has(match.road.id)) roads.set(match.road.id, match.road);
    return match.tag;
  });
  return { ...input, ring, edges, roads: [...roads.values()] };
}

function SpikeDiagnostics({ spike }: { spike: SpikeResult | null }) {
  return (
    spike && (
      <div hidden>
        <span data-testid="spike-r1">{spike.r1InsetSliceArea.toFixed(2)}</span>
        <span data-testid="spike-l1">{spike.l1InsetSliceArea.toFixed(2)}</span>
        <span data-testid="spike-h1">{spike.r1PlaneHeightAt20_6.toFixed(2)}</span>
        <span data-testid="spike-h2">{spike.r1PlaneHeightAt20_44.toFixed(2)}</span>
      </div>
    )
  );
}

export function App() {
  const [data, setData] = useState<SiteData | null>(null);
  const [input, setInput] = useState<PlotInput | null>(null);
  const [siteError, setSiteError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mode, setMode] = useState<'select' | 'polygon'>('select');
  const [edgeIndex, setEdgeIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(8);
  const [conceptId, setConceptId] = useState('');
  const fixture = FIXTURE_NAME === 'R1' || FIXTURE_NAME === 'L1' ? FIXTURE_NAME : undefined;
  const site = data ? (fixture ? FIXTURE_SITE : data.context) : null;
  const { spike, quick, full, pending, error } = useEnvelopeWorker(
    input,
    site,
    input?.options?.regime === 'auto' ? undefined : input?.options?.regime,
  );
  const latest = full?.data;
  const envelope = latest?.envelope;
  const selected = envelope?.selectedRegime;
  const regime = selected ? envelope?.regimes[selected] : undefined;
  const interim = quick && (!full || quick.seq > full.seq);
  const steps = interim ? quick.data.steps : regime?.steps;
  const step = steps?.[Math.min(stepIndex, steps.length - 1)];
  const concept = interim ? undefined : latest?.designs.find(({ design }) => design.id === conceptId);

  useEffect(() => {
    let active = true;
    loadSiteData()
      .then((siteData) => {
        if (!active) return;
        setData(siteData);
        const width = Number(new URLSearchParams(location.hash.slice(1)).get('width')) || 30;
        setInput(fixture ? fixturePlot(siteData.initial, fixture, width) : siteData.initial);
      })
      .catch((e: unknown) => {
        if (active) setSiteError(e instanceof Error ? e.message : 'Unable to load the site data.');
      });
    return () => {
      active = false;
    };
  }, [fixture]);

  useEffect(() => {
    if (spike) window.__spike = spike;
    return () => {
      delete window.__spike;
    };
  }, [spike]);

  useEffect(() => {
    if (!fixture || !data || !input) return;
    window.__envelopeFixture = {
      load: (name, width) => {
        setInput(fixturePlot(data.initial, name, width));
        setEdgeIndex(0);
        setStepIndex(8);
      },
      result: () => latest,
      ring: () => input.ring,
      projectVertex: (index, dx = 0, dy = 0) => {
        const [x, y] = input.ring[index];
        return window.__map?.project(toLonLat([x + dx, y + dy]));
      },
      setVertex: (index, point) => {
        const draw = window.__draw;
        const f = draw
          ?.getSnapshot()
          .find((shape) => shape.geometry.type === 'Polygon' && shape.properties.mode === 'polygon');
        if (!draw || f?.id === undefined) return;
        const next = input.ring.map((p, i) => (i === index ? point : p));
        const coordinates = [...next, next[0]].map((p) => toLonLat(p).map((v) => Math.round(v * 1e9) / 1e9));
        draw.updateFeatureGeometry(f.id, { type: 'Polygon', coordinates: [coordinates] });
      },
    };
    return () => {
      delete window.__envelopeFixture;
    };
  }, [data, fixture, input, latest]);

  if (siteError) return <p role="alert">{siteError}</p>;
  if (!data || !input) return <p role="status">Loading the Khlong San site…</p>;

  const index = Math.min(edgeIndex, input.edges.length - 1);
  const tag = input.edges[index];
  const road = tag?.kind === 'road' ? input.roads.find(({ id }) => id === tag.roadId) : undefined;
  const replaceEdge = (next: EdgeTag, newRoad?: Road) =>
    setInput(
      (previous) =>
        previous && {
          ...previous,
          edges: previous.edges.map((edge, i) => (i === index ? next : edge)),
          roads: newRoad ? [...previous.roads, newRoad] : previous.roads,
        },
    );
  const editRoad = (changes: Partial<Road>) =>
    setInput(
      (previous) =>
        previous && {
          ...previous,
          roads: previous.roads.map((entry) => (entry.id === road?.id ? { ...entry, ...changes } : entry)),
        },
    );
  const reset = () => {
    setInput(fixture ? fixturePlot(data.initial, fixture) : data.initial);
    setEdgeIndex(0);
    setStepIndex(8);
    setConceptId('');
    setMode('select');
  };

  return (
    <main className="app">
      <section className="map-shell" aria-label="Khlong San site">
        {mapError ? (
          <PlanView data={data} ring={input.ring} step={error ? undefined : step} />
        ) : (
          <MapView
            data={data}
            ring={input.ring}
            step={error ? undefined : step}
            concept={error ? undefined : concept}
            mode={mode}
            onMapError={setMapError}
            onPlotChange={(ring, replaced) => {
              setInput((previous) => previous && withEditedRing(previous, data, ring, replaced));
              if (replaced) {
                setEdgeIndex(0);
                setMode('select');
              }
            }}
          />
        )}
        <div className="map-tools">
          {!mapError && (
            <button
              type="button"
              aria-pressed={mode === 'polygon'}
              onClick={() => setMode((value) => (value === 'polygon' ? 'select' : 'polygon'))}
            >
              Draw plot
            </button>
          )}
          <button type="button" onClick={reset}>
            Reset plot
          </button>
        </div>
        {mapError && (
          <p role="status" className="map-message">
            {mapError}
          </p>
        )}
      </section>
      <aside className="panel">
        <h1>Bangkok ย.8 envelope</h1>
        <label>
          Building type
          <select
            data-testid="building-type"
            value={input.type}
            onChange={(e) => setInput({ ...input, type: e.target.value === 'office' ? 'office' : 'condo' })}
          >
            <option value="condo">Condo</option>
            <option value="office">Office</option>
          </select>
        </label>
        <label>
          Plot edge
          <select value={index} onChange={(e) => setEdgeIndex(Number(e.target.value))}>
            {input.edges.map((edge, i) => (
              <option value={i} key={i}>
                Edge {i + 1} · {edge.kind}
              </option>
            ))}
          </select>
        </label>
        <label>
          Edge category
          <select
            value={tag?.kind}
            onChange={(e) => {
              if (e.target.value === 'water') replaceEdge({ kind: 'water', widthClass: 'ge10' });
              else if (e.target.value === 'road') {
                const nearby = detectEdge(data, ringSegments(input.ring)[index]);
                const next = nearby.road ?? {
                  id: `edge-road-${index}`,
                  name: `Road on edge ${index + 1}`,
                  rowWidth: null,
                  continuesThrough: false,
                  l2Listed: false,
                };
                replaceEdge(
                  { kind: 'road', roadId: next.id },
                  input.roads.some(({ id }) => id === next.id) ? undefined : next,
                );
              } else replaceEdge({ kind: 'private' });
            }}
          >
            <option value="road">Road</option>
            <option value="private">Private boundary</option>
            <option value="water">Public waterway</option>
          </select>
        </label>
        {tag?.kind === 'water' && (
          <label>
            Waterway class
            <select
              value={tag.widthClass}
              onChange={(e) => {
                const value = e.target.value;
                replaceEdge({
                  kind: 'water',
                  widthClass: value === 'lt10' || value === 'large' ? value : 'ge10',
                });
              }}
            >
              <option value="lt10">Narrow waterway</option>
              <option value="ge10">Wide waterway</option>
              <option value="large">Lake or sea</option>
            </select>
          </label>
        )}
        {road && (
          <>
            <label>
              Road width (m)
              <input
                data-testid="road-width"
                type="number"
                min="0.1"
                step="0.1"
                value={road.rowWidth ?? ''}
                onChange={(e) =>
                  editRoad({ rowWidth: e.target.value === '' ? null : e.target.valueAsNumber })
                }
              />
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={road.continuesThrough}
                onChange={(e) => editRoad({ continuesThrough: e.target.checked })}
              />{' '}
              Road continues at this width
            </label>
          </>
        )}
        <label>
          Envelope step
          <input
            type="range"
            min={0}
            max={8}
            value={stepIndex}
            onChange={(e) => setStepIndex(Number(e.target.value))}
          />
        </label>
        {step && (
          <p className="step-description">
            <strong>{step.title}</strong> {step.note}
          </p>
        )}
        <p data-testid="worker-status" hidden>
          {spike ? 'ready' : 'loading…'}
        </p>
        <SpikeDiagnostics spike={spike} />
        {pending && (
          <p className="status" role="status">
            Updating envelope…
          </p>
        )}
        {error && (
          <p className="status" role="alert">
            {error}
          </p>
        )}
        {envelope && full && !error && (
          <div data-testid="envelope-result" data-sequence={full.seq}>
            <dl>
              <dt>Plot area</dt>
              <dd data-testid="plot-area">{envelope.plotArea.toFixed(1)} m²</dd>
              <dt>Maximum floor area</dt>
              <dd data-testid="gfa-max">{envelope.limits.gfaMax.toFixed(2)} m²</dd>
              <dt>Binding limit</dt>
              <dd data-testid="gfa-binding">{envelope.limits.gfaBinding}</dd>
              <dt>Envelope footprint</dt>
              <dd data-testid="footprint-area">{regime?.steps[8].footprintArea.toFixed(2)} m²</dd>
              <dt>Maximum height</dt>
              <dd data-testid="maximum-height">{envelope.limits.heightMax.toFixed(2)} m</dd>
            </dl>
            <ul className="regimes" aria-label="Available envelope regimes">
              {REGIMES.map((id) => (
                <li key={id} data-testid={`regime-${id}`}>
                  <strong>{id}</strong> {envelope.regimes[id].reason}
                </li>
              ))}
            </ul>
          </div>
        )}
        {latest?.designs.length ? (
          <label>
            Concept in 3D
            <select value={conceptId} onChange={(e) => setConceptId(e.target.value)}>
              <option value="">Envelope only</option>
              {latest.designs.map(({ design }) => (
                <option key={design.id} value={design.id}>
                  {design.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </aside>
    </main>
  );
}
