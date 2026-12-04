import { useEffect, useMemo, useState } from 'react';
import { formatArea, formatLength, formatVolume } from './format';
import { inputBounds, rowWidthProblem } from './engine/assumptions';
import type { EdgeTag, PlotInput, Road, SiteContext } from './engine/types';
import { pointSegmentDistance, ringSegments } from './geo/polygon';
import { toLonLat, type Vec2 } from './geo/projection';
import type { SpikeResult } from './geo/spike';
import { MapView } from './map/MapView';
import { PlanView } from './map/PlanView';
import type {} from './map/test-hooks';
import { detectEdge, fixturePlot, loadSiteData, type SiteData } from './map/site-data';
import { pack, REGIMES, type Regime } from './rules/helpers';
import type { RuleId } from './rules/types';
import { Assumptions } from './ui/Assumptions';
import { DesignPanel } from './ui/Designs';
import { RuleExplorer, RuleStatus, SourcesAbout } from './ui/Rules';
import { SiteWarnings } from './ui/Warnings';
import { useEnvelopeWorker } from './worker/client';

const FIXTURE_SITE: SiteContext = {};
const EDIT_ALIGNMENT_TOLERANCE = 0.25;
const FIXTURE_NAME = new URLSearchParams(location.hash.slice(1)).get('fixture');

declare global {
  interface Window {
    __spike?: SpikeResult;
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
  const [tab, setTab] = useState<'site' | 'rules' | 'designs'>('site');
  const [showAreas, setShowAreas] = useState(false);
  const [showDesign, setShowDesign] = useState(false);
  const [fixtureContext, setFixtureContext] = useState<SiteContext | 'committed'>(FIXTURE_SITE);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const fixture = FIXTURE_NAME === 'R1' || FIXTURE_NAME === 'L1' ? FIXTURE_NAME : undefined;
  const site = data ? (fixture && fixtureContext !== 'committed' ? fixtureContext : data.context) : null;
  const estimated = useMemo(
    () => data?.buildings.features.filter(({ properties }) => properties.est === true).length ?? 0,
    [data],
  );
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
  const inspectedConcept =
    latest?.designs.find(({ design }) => design.id === conceptId) ?? latest?.designs[0];
  const renderedConcept = !interim && showDesign && !error ? inspectedConcept : undefined;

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
  }, [fixture, loadAttempt]);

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
        setFixtureContext(FIXTURE_SITE);
        setInput(fixturePlot(data.initial, name, width));
        setEdgeIndex(0);
        setStepIndex(8);
      },
      loadPlot: (plot, context = 'committed') => {
        setFixtureContext(context);
        setInput(plot);
        setEdgeIndex(0);
        setStepIndex(8);
      },
      result: () => latest,
      ring: () => input.ring,
      projectPoint: (point) => window.__map?.project(toLonLat(point)),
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

  if (siteError)
    return (
      <main className="load-screen">
        <h1>Site data unavailable</h1>
        <p role="alert">{siteError}</p>
        <button
          type="button"
          onClick={() => {
            setSiteError(null);
            setLoadAttempt((value) => value + 1);
          }}
        >
          Retry
        </button>
      </main>
    );
  if (!data || !input)
    return (
      <main className="load-screen">
        <h1>Development envelope</h1>
        <p role="status">Loading the Khlong San site…</p>
      </main>
    );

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
    setFixtureContext(FIXTURE_SITE);
    setEdgeIndex(0);
    setStepIndex(8);
    setConceptId('');
    setShowDesign(false);
    setMode('select');
  };
  const editOptions = (options: NonNullable<PlotInput['options']>) => setInput({ ...input, options });
  const ids = new Set<RuleId>(['Z1', 'Z2', input.type === 'condo' ? 'Z3' : 'Z4', 'B12', 'B13', 'B16']);
  if (input.type === 'office') {
    ids.add('Z7');
    ids.add('Z8');
  }
  for (const entry of regime?.steps ?? []) entry.ruleIds.forEach((id) => ids.add(id));
  for (const item of inspectedConcept?.checklist ?? []) ids.add(item.ruleId);
  for (const warning of latest?.site.warnings ?? []) {
    if (warning.kind === 'riverside') ids.add('SA2');
    else if (warning.kind === 'taksin') ids.add('SA1');
    else if (warning.kind === 'krung-thonburi') ids.add('SA4');
  }
  if (input.options?.rainwaterVolume !== undefined) ids.add('Z11');

  return (
    <div className="workspace">
      <header className="workspace-header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div>
            <p>Khlong San · Bangkok</p>
            <h1>Development envelope</h1>
          </div>
        </div>
        <span className="site-chip">
          {latest?.site.subAreas[0] ?? pack.pack.demoSubArea} · Feasibility study
        </span>
      </header>
      <main className="app">
        <section className="map-shell" aria-label="Khlong San site">
          {mapError ? (
            <PlanView data={data} ring={input.ring} step={error ? undefined : step} />
          ) : (
            <MapView
              data={data}
              ring={input.ring}
              step={error ? undefined : step}
              concept={renderedConcept}
              showAreas={showAreas}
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
          <div className="map-key" aria-label="Map key">
            <span>
              <i className="key-envelope" /> Envelope
            </span>
            {renderedConcept && (
              <span>
                <i className="key-design" /> Concept
              </span>
            )}
            <span>
              <i className="key-estimated" /> Estimated context
            </span>
          </div>
          {mode === 'polygon' && (
            <p className="map-instruction" role="status">
              Click each corner. Click the first corner again to close the plot.
            </p>
          )}
          {mapError && (
            <p role="status" className="map-message">
              {mapError}
            </p>
          )}
        </section>
        <aside className="panel">
          <SiteWarnings
            input={input}
            site={latest?.site}
            estimated={estimated}
            showAreas={showAreas}
            onShowAreas={setShowAreas}
            onProvisional={(enabled) => editOptions({ ...input.options, riversideProvisional: enabled })}
          />
          <nav className="panel-nav" aria-label="Analysis sections">
            {(['site', 'rules', 'designs'] as const).map((section) => (
              <button
                type="button"
                key={section}
                aria-pressed={tab === section}
                onClick={() => setTab(section)}
              >
                {section === 'site' ? 'Site & envelope' : section === 'rules' ? 'Rules' : 'Designs'}
              </button>
            ))}
          </nav>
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
            <p className="status error" role="alert">
              {error}
            </p>
          )}
          {tab === 'site' && (
            <>
              <section className="panel-section input-section" aria-labelledby="inputs-title">
                <div className="section-title">
                  <h2 id="inputs-title">Plot inputs</h2>
                  <span>{road?.name ?? 'Edit parcel boundaries'}</span>
                </div>
                <label>
                  Building type
                  <select
                    data-testid="building-type"
                    value={input.type}
                    onChange={(e) => {
                      const type = e.target.value === 'office' ? 'office' : 'condo';
                      setInput({
                        ...input,
                        type,
                        options: {
                          ...input.options,
                          floorHeight: undefined,
                          design: { ...input.options?.design, efficiency: undefined },
                        },
                      });
                    }}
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
                        min={inputBounds.rowWidth.min}
                        max={inputBounds.rowWidth.max}
                        step="0.1"
                        aria-describedby="road-width-help"
                        value={road.rowWidth ?? ''}
                        onChange={(e) =>
                          editRoad({ rowWidth: e.target.value === '' ? null : e.target.valueAsNumber })
                        }
                      />
                    </label>
                    {rowWidthProblem(road.name, road.rowWidth) ? (
                      <small id="road-width-help" className="field-warning" data-testid="road-width-warning">
                        {rowWidthProblem(road.name, road.rowWidth)}
                      </small>
                    ) : (
                      <small id="road-width-help" className="field-help">
                        Right-of-way width, {inputBounds.rowWidth.min}–{inputBounds.rowWidth.max} m.
                      </small>
                    )}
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
                  Envelope regime
                  <select
                    value={input.options?.regime ?? 'auto'}
                    onChange={(event) =>
                      editOptions({ ...input.options, regime: event.target.value as Regime | 'auto' })
                    }
                  >
                    <option value="auto">Auto · most usable area</option>
                    {REGIMES.map((id) => (
                      <option value={id} key={id} disabled={!!envelope && !envelope.regimes[id].allowed}>
                        {id}
                      </option>
                    ))}
                  </select>
                </label>
              </section>
              {envelope && full && !error && (
                <section className="panel-section" data-testid="envelope-result" data-sequence={full.seq}>
                  <div className="section-title">
                    <h2>Envelope limits</h2>
                    <span>{selected}</span>
                  </div>
                  <dl className="metrics">
                    <div className="primary-metric">
                      <dt>Maximum floor area</dt>
                      <dd data-testid="gfa-max">{formatArea(envelope.limits.gfaMax)}</dd>
                      <small className="metric-line">
                        Binding limit: <span data-testid="gfa-binding">{envelope.limits.gfaBinding}</span>
                      </small>
                      <small className="metric-line" data-testid="gfa-equation">
                        FAR {Number(envelope.limits.far.toFixed(4))} × plot {formatArea(envelope.plotArea)} ={' '}
                        {formatArea(envelope.limits.far * envelope.plotArea)}
                      </small>
                      <span className="metric-rule">{envelope.limits.gfaRule}</span>
                    </div>
                    <div>
                      <dt>Maximum height</dt>
                      <dd data-testid="maximum-height">{formatLength(envelope.limits.heightMax)}</dd>
                      <span className="metric-rule">
                        {steps?.find((item) => item.id === 'E6')?.ruleIds.join(', ') || 'B3 · B6'}
                      </span>
                    </div>
                    <div>
                      <dt>Envelope footprint</dt>
                      <dd data-testid="footprint-area">
                        {regime ? formatArea(regime.steps[8].footprintArea) : '—'}
                      </dd>
                      <span className="metric-rule">E8</span>
                    </div>
                    <div>
                      <dt>Plot area</dt>
                      <dd data-testid="plot-area">{formatArea(envelope.plotArea)}</dd>
                      <span className="metric-rule">Survey input</span>
                    </div>
                    <div>
                      <dt>Coverage limit</dt>
                      <dd>{formatArea(envelope.limits.coverageMax)}</dd>
                      <span className="metric-rule">Z2 · B10</span>
                    </div>
                    <div>
                      <dt>Required open space</dt>
                      <dd>{formatArea(envelope.limits.openSpaceReq)}</dd>
                      <span className="metric-rule">Z2 · B10</span>
                    </div>
                    <div>
                      <dt>Parking at floor-area cap</dt>
                      <dd>{envelope.limits.parkingRequired} required</dd>
                      <span className="metric-rule">{envelope.limits.parkingAllocated} planned · B12</span>
                    </div>
                    {latest?.site.officeTier !== null && latest?.site.officeTier !== undefined && (
                      <div>
                        <dt>Office zoning tier</dt>
                        <dd data-testid="office-tier">{formatArea(latest.site.officeTier)}</dd>
                        <span className="metric-rule">
                          {envelope.nearStation
                            ? 'Operating station exception · Z8'
                            : 'Road frontage · Z4, Z7'}
                        </span>
                      </div>
                    )}
                  </dl>
                  <ul className="regimes" aria-label="Available envelope regimes">
                    {REGIMES.map((id) => (
                      <li key={id} data-testid={`regime-${id}`}>
                        <strong>{id}</strong> {envelope.regimes[id].reason}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <section className="panel-section" aria-labelledby="steps-title">
                <h2 id="steps-title">Envelope steps</h2>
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
                  <div className="step-description">
                    <div>
                      <strong>
                        {step.id} · {step.title}
                      </strong>
                      <RuleStatus status={step.status} />
                    </div>
                    <p>{step.note}</p>
                    {!!step.ruleIds.length && <small>{step.ruleIds.join(' · ')}</small>}
                    {step.removedVolume > 0 && (
                      <small>
                        {formatArea(step.removedArea)} removed at ground · {formatVolume(step.removedVolume)}{' '}
                        removed
                      </small>
                    )}
                    {step.id === 'E7' &&
                      regime?.farFillHeight !== null &&
                      regime?.farFillHeight !== undefined && (
                        <small>
                          Illustrative floor-area fill height: {formatLength(regime.farFillHeight)} ·{' '}
                          {regime.limits.gfaRule}
                        </small>
                      )}
                  </div>
                )}
                {regime && (
                  <ol className="step-list">
                    {regime.steps.map((entry, i) => (
                      <li key={entry.id}>
                        <button
                          type="button"
                          aria-pressed={i === stepIndex}
                          onClick={() => {
                            setStepIndex(i);
                            setShowDesign(false);
                          }}
                        >
                          <strong>{entry.id}</strong>
                          <span>{entry.title}</span>
                          {entry.ruleIds.includes('SA2') && <small>Provisional</small>}
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
              <Assumptions
                key={`${input.type}-${input.options?.floorHeight ?? 'default'}`}
                input={input}
                onEdit={editOptions}
              />
            </>
          )}
          {tab === 'rules' && <RuleExplorer ids={[...ids]} />}
          {tab === 'designs' && (
            <DesignPanel
              designs={latest?.designs ?? []}
              issues={latest?.issues ?? []}
              selected={error ? undefined : inspectedConcept}
              onSelect={setConceptId}
              displayed={showDesign}
              onDisplay={setShowDesign}
            />
          )}
          <SourcesAbout attribution={data.attribution} />
        </aside>
      </main>
    </div>
  );
}
