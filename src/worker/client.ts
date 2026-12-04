import type { WorkerRequest, WorkerResponse } from './protocol';

let worker: Worker | null = null;
let seq = 0;

export function runWorkerSpike(): Promise<WorkerResponse> {
  if (!worker) {
    worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
  }
  const w = worker;
  const mySeq = ++seq;
  return new Promise((resolve) => {
    const onMsg = (ev: MessageEvent<WorkerResponse>) => {
      if (ev.data.seq !== mySeq) return; // stale results are dropped
      w.removeEventListener('message', onMsg);
      resolve(ev.data);
    };
    w.addEventListener('message', onMsg);
    const req: WorkerRequest = { seq: mySeq, kind: 'spike' };
    w.postMessage(req);
  });
}
