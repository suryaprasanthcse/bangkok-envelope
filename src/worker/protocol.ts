import type { SpikeResult } from '../geo/spike';

export type WorkerRequest = { seq: number; kind: 'spike' };
export type WorkerResponse =
  | { seq: number; kind: 'spike'; ok: true; result: SpikeResult; ms: number }
  | { seq: number; kind: 'spike'; ok: false; error: string };
