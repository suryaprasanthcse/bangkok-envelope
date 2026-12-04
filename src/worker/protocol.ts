import type { SpikeResult } from '../geo/spike';
import type { MeshOptions } from 'manifold-3d';
import type { CheckItem } from '../check/result';
import type { Design } from '../designs/types';
import type { designTotals } from '../designs/programme';
import type { EnvelopeResult, PhaseAEnvelope, PlotInput, SiteContext } from '../engine/types';
import type { Regime } from '../rules/helpers';
import type { inspectSite } from '../engine/site-diagnostics';

export type WorkerRequest =
  | { seq: number; kind: 'spike' }
  | { seq: number; kind: 'site'; context: SiteContext }
  | { seq: number; kind: 'envelope'; phase: 'A' | 'B'; input: PlotInput; regime?: Regime };

export interface RenderedDesign {
  design: Design;
  mesh: MeshOptions;
  totals: ReturnType<typeof designTotals>;
  checklist: CheckItem[];
}

export interface FullResult {
  envelope: EnvelopeResult;
  site: ReturnType<typeof inspectSite>;
  designs: RenderedDesign[];
  issues: { id: Design['id']; reason: string }[];
}

export type WorkerResponse =
  | { seq: number; kind: 'spike'; ok: true; result: SpikeResult; ms: number }
  | { seq: number; kind: 'envelope'; phase: 'A'; ok: true; result: PhaseAEnvelope; ms: number }
  | { seq: number; kind: 'envelope'; phase: 'B'; ok: true; result: FullResult; ms: number }
  | { seq: number; kind: 'envelope' | 'spike'; ok: false; error: string };
