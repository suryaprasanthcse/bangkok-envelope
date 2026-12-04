/// <reference lib="webworker" />
// The worker owns manifold-3d and caches results for the current site (BLUEPRINT §8).
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { MeshOptions } from 'manifold-3d';
import { checkDesign } from '../check/check-design';
import { item, type CheckItem } from '../check/result';
import { generateDesigns } from '../designs/generate';
import { designTotals } from '../designs/programme';
import type { Design } from '../designs/types';
import { buildEnvelope, buildRegime } from '../engine/envelope';
import { inspectSite } from '../engine/site-diagnostics';
import type { SiteContext } from '../engine/types';
import { loadManifold, type ManifoldToplevel } from '../geo/manifold';
import { meshData, withGeometry } from '../geo/sections';
import { runSpike } from '../geo/spike';
import type { WorkerRequest, WorkerResponse } from './protocol';

declare const self: DedicatedWorkerGlobalScope;

let site: SiteContext = {};
let newest = 0;
const cache = new Map<string, Extract<WorkerResponse, { kind: 'envelope'; ok: true }>>();
const MEMO_SIZE = 12;

function designMesh(wasm: ManifoldToplevel, design: Design): MeshOptions {
  return withGeometry((own) => {
    const meshes = design.floors
      .filter(({ z1 }) => z1 > 0)
      .map(({ polygon, z0, z1 }) => {
        const section = own(new wasm.CrossSection(polygon, 'EvenOdd'));
        const slab = own(wasm.Manifold.extrude(section, z1 - z0));
        return meshData(own(slab.translate([0, 0, z0])));
      });
    const vertProperties = new Float32Array(
      meshes.reduce((size, mesh) => size + mesh.vertProperties.length, 0),
    );
    const triVerts = new Uint32Array(meshes.reduce((size, mesh) => size + mesh.triVerts.length, 0));
    let pos = 0;
    let tri = 0;
    for (const mesh of meshes) {
      vertProperties.set(mesh.vertProperties, pos);
      for (const index of mesh.triVerts) triVerts[tri++] = index + pos / 3;
      pos += mesh.vertProperties.length;
    }
    return { numProp: 3, vertProperties, triVerts };
  });
}

self.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const request = ev.data;
  const { seq, kind } = request;
  if (kind === 'site') {
    site = request.context;
    cache.clear();
    return;
  }
  if (kind === 'envelope') newest = Math.max(newest, seq);
  try {
    const wasm = await loadManifold(wasmUrl);
    const t0 = performance.now();
    if (kind === 'spike') {
      const result = runSpike(wasm);
      self.postMessage({ seq, kind, ok: true, result, ms: performance.now() - t0 } satisfies WorkerResponse);
      return;
    }
    if (seq < newest) return;
    const { input, phase, regime } = request;
    const key = JSON.stringify([phase, regime, input]);
    const cached = cache.get(key);
    if (cached) {
      self.postMessage({ ...cached, seq, ms: performance.now() - t0 });
      return;
    }
    let msg: Extract<WorkerResponse, { kind: 'envelope'; ok: true }>;
    if (phase === 'A') {
      const result = buildRegime(wasm, input, regime ?? 'LR23', site, { phase: 'A' });
      msg = { seq, kind, phase, ok: true, result, ms: performance.now() - t0 };
    } else {
      const envelope = buildEnvelope(wasm, input, site);
      const generated = generateDesigns(wasm, input, envelope, site, input.options?.design);
      const diagnostics = inspectSite(wasm, input, site, envelope.nearStation);
      const siteChecks: CheckItem[] = [];
      if (diagnostics.warnings.some(({ kind }) => kind === 'krung-thonburi')) {
        siteChecks.push(
          item(
            'krung-thonburi',
            'SA4',
            'Krung Thonburi Road ordinance',
            'not checked',
            'Plot overlaps ordinance',
            'Verify applicable conditions',
            '',
            'The ordinance text is unread.',
          ),
        );
      }
      if (
        input.options?.riversideProvisional === false &&
        diagnostics.warnings.some(({ kind }) => kind === 'riverside')
      ) {
        siteChecks.push(
          item(
            'riverside-disabled',
            'SA2',
            'Riverside height limits',
            'not checked',
            'Provisional caps switched off',
            'Verify applicable conditions',
            '',
            'The primary ordinance text is unread.',
          ),
        );
      }
      const designs = generated.designs.map((design) => ({
        design,
        mesh: designMesh(wasm, design),
        totals: designTotals(wasm, input, design),
        checklist: [...checkDesign(wasm, input, design, site).items, ...siteChecks],
      }));
      msg = {
        seq,
        kind,
        phase,
        ok: true,
        result: { envelope, site: diagnostics, designs, issues: generated.issues },
        ms: performance.now() - t0,
      };
    }
    cache.set(key, msg);
    if (cache.size > MEMO_SIZE) cache.delete(cache.keys().next().value!);
    self.postMessage(msg);
  } catch (e) {
    const msg: WorkerResponse = { seq, kind, ok: false, error: e instanceof Error ? e.message : String(e) };
    self.postMessage(msg);
  }
};
