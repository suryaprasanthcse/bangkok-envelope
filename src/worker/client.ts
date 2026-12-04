import { useEffect, useRef, useState } from 'react';
import type { PhaseAEnvelope, PlotInput, SiteContext } from '../engine/types';
import type { SpikeResult } from '../geo/spike';
import type { Regime } from '../rules/helpers';
import type { FullResult, WorkerRequest, WorkerResponse } from './protocol';

export function useEnvelopeWorker(input: PlotInput | null, site: SiteContext | null, regime?: Regime) {
  const worker = useRef<Worker | null>(null);
  const sequence = useRef(0);
  const [spike, setSpike] = useState<SpikeResult | null>(null);
  const [quick, setQuick] = useState<{ seq: number; data: PhaseAEnvelope } | null>(null);
  const [full, setFull] = useState<{ seq: number; data: FullResult } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const previousRegime = useRef<Regime | undefined>(regime);
  previousRegime.current = regime ?? full?.data.envelope.selectedRegime;

  useEffect(() => {
    const active = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    worker.current = active;
    active.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      if (data.kind === 'spike') {
        if (data.ok) setSpike(data.result);
        else setError(data.error);
        return;
      }
      if (data.ok) {
        performance.measure(`envelope phase ${data.phase}`, {
          start: Math.max(0, performance.now() - data.ms),
          duration: data.ms,
        });
      }
      if (data.seq !== sequence.current) return;
      if (!data.ok) {
        setError(data.error);
        setPending(false);
      } else if (data.phase === 'A') {
        setQuick({ seq: data.seq, data: data.result });
        setError(null);
      } else {
        setFull({ seq: data.seq, data: data.result });
        setError(null);
        setPending(false);
      }
    };
    active.onerror = () => {
      setError('The geometry worker could not start.');
      setPending(false);
    };
    active.postMessage({ kind: 'spike', seq: 0 } satisfies WorkerRequest);
    return () => {
      active.terminate();
      worker.current = null;
    };
  }, []);

  useEffect(() => {
    if (site)
      worker.current?.postMessage({
        kind: 'site',
        seq: sequence.current,
        context: site,
      } satisfies WorkerRequest);
  }, [site]);

  useEffect(() => {
    if (!input || !site || !worker.current) return;
    const active = worker.current;
    const seq = ++sequence.current;
    setPending(true);
    const quickRequest = requestAnimationFrame(() =>
      active.postMessage({
        seq,
        kind: 'envelope',
        phase: 'A',
        input,
        regime: previousRegime.current,
      } satisfies WorkerRequest),
    );
    const finalRequest = window.setTimeout(
      () => active.postMessage({ seq, kind: 'envelope', phase: 'B', input } satisfies WorkerRequest),
      150,
    );
    return () => {
      cancelAnimationFrame(quickRequest);
      window.clearTimeout(finalRequest);
      sequence.current = seq + 1;
    };
  }, [input, site]);

  return { spike, quick, full, pending, error };
}
