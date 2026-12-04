/// <reference types="vite/client" />
// P8 follow-up (audit fixes, D-044): E1 lists a no-build strip's rules only when the strip covers part of the plot.
// Uses the committed site data in public/data, read through the app's own loader.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { buildEnvelope, buildRegime } from '../../src/engine/envelope';
import type { PlotInput } from '../../src/engine/types';
import { loadManifold, type ManifoldToplevel } from '../../src/geo/manifold';
import { toLocal, type Vec2 } from '../../src/geo/projection';
import { loadSiteData, type SiteData } from '../../src/map/site-data';
import { REGIMES } from '../../src/rules/helpers';

let wasm: ManifoldToplevel;
let data: SiteData;
beforeAll(async () => {
  wasm = await loadManifold();
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync(`public${url}`)));
  try {
    data = await loadSiteData();
  } finally {
    vi.unstubAllGlobals();
  }
});

describe('E1 strip labels follow their effect on the real site', () => {
  it('the default inland plot lists no planned-road or riverside strip and no provisional step', () => {
    // The committed site holds planned rights of way and riverside bands, only not on this plot.
    expect(data.context.plannedRightsOfWay?.length).toBeGreaterThan(0);
    expect(data.context.riversideBands?.length).toBeGreaterThan(0);
    const result = buildEnvelope(wasm, data.initial, data.context);
    for (const regime of REGIMES) {
      const { steps } = result.regimes[regime];
      const e1 = steps[1];
      expect(e1.ruleIds, regime).not.toContain('Z10');
      expect(e1.ruleIds, regime).not.toContain('SA2');
      expect(e1.ruleIds, regime).toEqual([]);
      expect(e1.removedArea, regime).toBe(0);
      expect(e1.note, regime).not.toMatch(/provisional/i);
      // The step list shows its "Provisional" badge on any step that lists SA2 (src/App.tsx).
      expect(steps.filter(({ ruleIds }) => ruleIds.includes('SA2')).map(({ id }) => id), regime).toEqual([]);
    }
  });

  it('a plot on the real 0–3 m riverside band lists SA2 on E1 and loses that area', () => {
    const near = toLocal([100.5106, 13.724]);
    const vertices = (data.context.riversideBands ?? [])
      .filter(({ index }) => index === 0)
      .flatMap(({ polygon }) => polygon[0]);
    expect(vertices.length).toBeGreaterThan(0);
    const [cx, cy] = vertices.reduce((best, p) =>
      Math.hypot(p[0] - near[0], p[1] - near[1]) < Math.hypot(best[0] - near[0], best[1] - near[1]) ? p : best,
    );
    const ring: Vec2[] = [
      [cx - 20, cy - 25],
      [cx + 20, cy - 25],
      [cx + 20, cy + 25],
      [cx - 20, cy + 25],
    ];
    const input: PlotInput = { ring, edges: ring.map(() => ({ kind: 'private' })), roads: [], type: 'condo' };
    const on = buildRegime(wasm, input, 'LR23', data.context).steps[1];
    expect(on.ruleIds).toContain('SA2');
    expect(on.note).toMatch(/riverside band is provisional/);
    expect(on.removedArea).toBeGreaterThan(1);
    const off = buildRegime(
      wasm,
      { ...input, options: { riversideProvisional: false } },
      'LR23',
      data.context,
    ).steps[1];
    expect(off.ruleIds).not.toContain('SA2');
    expect(off.footprintArea - on.footprintArea).toBeGreaterThan(1);
  });
});
