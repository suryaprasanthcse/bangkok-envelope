import { expect, test, type Page } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { readFileSync, readdirSync } from 'node:fs';
import type { FullResult } from '../../src/worker/protocol';
import type { Vec2 } from '../../src/geo/projection';

const provider = 'https://tiles.openfreemap.org';
test.beforeEach(async ({ page }) => {
  await page.route(`${provider}/**`, (route) => route.fulfill({ json: {} }));
});

interface FixtureControls {
  load: (name: 'R1' | 'L1', width?: number) => void;
  result: () => FullResult | undefined;
  projectVertex: (index: number, dx?: number, dy?: number) => { x: number; y: number } | undefined;
  setVertex: (index: number, point: Vec2) => void;
  ring: () => Vec2[];
}
declare global {
  interface Window {
    __envelopeFixture?: FixtureControls;
  }
}

async function values(page: Page) {
  const rows = ['gfa-max', 'footprint-area', 'maximum-height'] as const;
  const visible = await Promise.all(
    rows.map(async (id) => parseFloat(await page.getByTestId(id).innerText())),
  );
  const worker = await page.evaluate(() => {
    const envelope = window.__envelopeFixture?.result()?.envelope;
    if (!envelope) return [];
    return [
      envelope.limits.gfaMax,
      envelope.regimes[envelope.selectedRegime].steps[8].footprintArea,
      envelope.limits.heightMax,
    ];
  });
  expect(visible).toEqual(worker.map((number) => Number(number.toFixed(2))));
  return { gfa: visible[0], footprint: visible[1], height: visible[2] };
}

test('R1 and L1 show the worker and hand-calculated dimensions for both road widths', async ({ page }) => {
  const exceptions: string[] = [];
  const external: string[] = [];
  page.on('pageerror', (error) => exceptions.push(error.message));
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (
      ['http:', 'https:'].includes(url.protocol) &&
      url.origin !== provider &&
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    ) {
      external.push(url.origin);
    }
  });
  await page.goto('/#fixture=R1');
  const expected = [
    { fixture: 'R1', width: 30, gfa: 12000, footprint: 1064, height: 148 },
    { fixture: 'R1', width: 6, gfa: 9999.99, footprint: 1496, height: 23 },
    { fixture: 'L1', width: 30, gfa: 16200, footprint: 1411.73, height: 168 },
    { fixture: 'L1', width: 6, gfa: 9999.99, footprint: 2017.93, height: 23 },
  ] as const;
  await expect(page.getByTestId('envelope-result')).toBeVisible();
  for (const row of expected) {
    const result = page.getByTestId('envelope-result');
    const before = await result.getAttribute('data-sequence');
    await page.evaluate(({ fixture, width }) => window.__envelopeFixture!.load(fixture, width), row);
    await expect(result).not.toHaveAttribute('data-sequence', before!);
    const actual = await values(page);
    expect(actual.gfa).toBeCloseTo(row.gfa, 2);
    expect(Math.abs(actual.footprint - row.footprint) / row.footprint).toBeLessThanOrEqual(0.005);
    expect(Math.abs(actual.height - row.height)).toBeLessThanOrEqual(0.05);
  }
  expect(exceptions).toEqual([]);
  expect(external).toEqual([]);
});

test('dragging a vertex and changing the road or use refreshes numbers without navigation', async ({
  page,
}) => {
  await page.goto('/#fixture=R1');
  await expect(page.getByTestId('gfa-max')).toHaveText('12000.00 m²');
  const width = page.getByTestId('road-width');
  await width.fill('6');
  await expect(page.getByTestId('regime-HR')).toContainText('needs a road ≥ 10 m');
  expect(
    await page.evaluate(() => window.__envelopeFixture!.result()!.envelope.regimesAllowed),
  ).not.toContain('HR');
  await width.fill('30');
  await expect(page.getByTestId('gfa-max')).toHaveText('12000.00 m²');
  await page.getByTestId('building-type').selectOption('office');
  await expect(page.getByTestId('gfa-max')).toHaveText('10000.00 m²');
  await expect(page.getByTestId('gfa-binding')).toHaveText('office tier');
  await page.getByTestId('building-type').selectOption('condo');
  await expect(page.getByTestId('gfa-max')).toHaveText('12000.00 m²');

  let navigations = 0;
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) navigations++;
  });
  await page.waitForFunction(() => !!window.__envelopeFixture?.projectVertex(2));
  const { start, end, expected } = await page.evaluate(() => {
    const fixture = window.__envelopeFixture!;
    const [x, y] = fixture.ring()[2];
    return { start: fixture.projectVertex(2)!, end: fixture.projectVertex(2, 5, 0)!, expected: [x + 5, y] };
  });
  const bounds = (await page.getByTestId('map').boundingBox())!;
  await page.mouse.move(bounds.x + start.x, bounds.y + start.y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + end.x, bounds.y + end.y, { steps: 11 });
  await page.mouse.up();
  await expect(page.getByTestId('gfa-max')).not.toHaveText('12000.00 m²');
  const moved = await page.evaluate(() => window.__envelopeFixture!.ring()[2]);
  expect(Math.hypot(moved[0] - expected[0], moved[1] - expected[1])).toBeLessThan(0.5);
  expect(navigations).toBe(0);
  await page.getByTestId('map').screenshot({ path: 'test-results/g6-live.png' });
});

test('the live geometry and drag frames stay within budget', async ({ page }) => {
  await page.goto('/#fixture=L1');
  await expect(page.getByTestId('gfa-max')).toHaveText('16200.00 m²');
  await page.waitForFunction(() => !!window.__envelopeFixture?.projectVertex(2));
  const samples = await page.evaluate(async () => {
    performance.clearMeasures('envelope phase A');
    const initial = window.__envelopeFixture!.ring()[2];
    const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
    const timings: number[] = [];
    let previous = await frame();
    for (let i = 0; i < 24; i++) {
      window.__envelopeFixture!.setVertex(2, [initial[0] + (i + 1) / 15, initial[1]]);
      const next = await frame();
      if (i >= 3) timings.push(next - previous);
      previous = next;
    }
    return timings;
  });
  await expect(page.getByTestId('gfa-max')).not.toHaveText('16200.00 m²');
  const phaseA = await page.evaluate(() =>
    performance.getEntriesByName('envelope phase A').map(({ duration }) => duration),
  );
  const p95 = (times: number[]) => times.sort((a, b) => a - b)[Math.ceil(0.95 * times.length) - 1];
  expect(phaseA.length).toBeGreaterThanOrEqual(10);
  const phaseMs = p95(phaseA);
  const frameMs = p95(samples);
  console.info(`Phase A p95 ${phaseMs.toFixed(2)} ms · drag frame p95 ${frameMs.toFixed(2)} ms`);
  expect(phaseMs, 'Phase A p95 in the browser worker').toBeLessThan(30);
  expect(frameMs, 'Drag frame p95').toBeLessThan(33);
});

test('committed context data stays within the compressed budget', () => {
  const bytes = readdirSync('public/data').reduce(
    (sum, path) => sum + gzipSync(readFileSync(`public/data/${path}`)).length,
    0,
  );
  expect(bytes).toBeLessThan(3 * 1024 * 1024);
});

test('the 2D plan preserves geometry and limits when WebGL is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(original, {
      apply(target, receiver, args) {
        return args[0] === 'webgl2' || args[0] === 'webgl' ? null : Reflect.apply(target, receiver, args);
      },
    });
  });
  await page.goto('/#fixture=R1');
  await expect(page.getByRole('img', { name: '2D site plan and envelope footprint' })).toBeVisible();
  await expect(page.getByTestId('gfa-max')).toHaveText('12000.00 m²');
});

const mockStyle = {
  version: 8,
  sources: { test: { type: 'vector', tiles: [`${provider}/gate-vector/{z}/{x}/{y}.pbf`] } },
  layers: [
    {
      id: 'water',
      type: 'fill',
      source: 'test',
      'source-layer': 'water',
      paint: { 'fill-color': '#cee1ea' },
    },
  ],
};

test('the online basemap shows required attribution with usable tiles', async ({ page }) => {
  await page.route(`${provider}/styles/liberty`, (route) => route.fulfill({ json: mockStyle }));
  await page.route(`${provider}/gate-vector/**`, (route) =>
    route.fulfill({
      contentType: 'application/x-protobuf',
      body: Buffer.from([0x1a, 12, 0x0a, 5, 0x77, 0x61, 0x74, 0x65, 0x72, 0x28, 0x80, 0x20, 0x78, 2]),
    }),
  );
  await page.goto('/#fixture=R1');
  await expect(page.getByTestId('map')).toHaveAttribute('data-basemap', 'openfreemap');
  await expect(page.getByRole('link', { name: '© OpenMapTiles' })).toBeAttached();
  await expect(page.getByTestId('gfa-max')).toHaveText('12000.00 m²');
});

test('blocked OpenFreeMap tiles restore the local site map and keep the editing session', async ({
  page,
}) => {
  let blocked = 0;
  await page.route(`${provider}/styles/liberty`, (route) => route.fulfill({ json: mockStyle }));
  await page.route(`${provider}/gate-vector/**`, (route) => {
    blocked++;
    return route.abort('internetdisconnected');
  });
  await page.goto('/#fixture=L1');
  await expect.poll(() => blocked).toBeGreaterThan(0);
  await expect(page.getByTestId('map')).toHaveAttribute('data-basemap', 'local');
  expect(
    await page.evaluate(
      () =>
        (
          window as Window & { __map?: { getLayer: (id: string) => { id: string } | undefined } }
        ).__map?.getLayer('context-buildings')?.id,
    ),
  ).toBe('context-buildings');
  await expect(page.getByTestId('gfa-max')).toHaveText('16200.00 m²');
  await page.getByTestId('road-width').fill('6');
  await expect(page.getByTestId('gfa-max')).toHaveText('9999.99 m²');
});
