/// <reference lib="webworker" />
// The worker owns manifold-3d (BLUEPRINT §3). P0: spike only.
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { loadManifold } from '../geo/manifold';
import { runSpike } from '../geo/spike';
import type { WorkerRequest, WorkerResponse } from './protocol';

declare const self: DedicatedWorkerGlobalScope;

self.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const { seq } = ev.data;
  try {
    const wasm = await loadManifold(wasmUrl);
    const t0 = performance.now();
    const result = runSpike(wasm);
    const msg: WorkerResponse = { seq, kind: 'spike', ok: true, result, ms: performance.now() - t0 };
    self.postMessage(msg);
  } catch (e) {
    const msg: WorkerResponse = { seq, kind: 'spike', ok: false, error: String(e) };
    self.postMessage(msg);
  }
};
