import { expect, test, type Page } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { readFileSync, readdirSync } from 'node:fs';
import type {} from '../../src/map/test-hooks';
import { parseDisplayed as num } from '../../src/format';

const provider = 'https://tiles.openfreemap.org';
test.beforeEach(async ({ page }) => {
  await page.route(`${provider}/**`, (route) => route.fulfill({ json: {} }));
});

async function values(page: Page) {
  const rows = ['gfa-max', 'footprint-area', 'maximum-height'] as const;
  const visible = await Promise.all(rows.map(async (id) => num(await page.getByTestId(id).innerText())));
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
  await page.goto('./#fixture=R1');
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
  await page.goto('./#fixture=R1');
  await expect(page.getByTestId('gfa-max')).toHaveText('12,000.00 m²');
  const width = page.getByTestId('road-width');
  await width.fill('6');
  await expect(page.getByTestId('regime-HR')).toContainText('needs a road ≥ 10 m');
  expect(
    await page.evaluate(() => window.__envelopeFixture!.result()!.envelope.regimesAllowed),
  ).not.toContain('HR');
  await width.fill('30');
  await expect(page.getByTestId('gfa-max')).toHaveText('12,000.00 m²');
  await page.getByTestId('building-type').selectOption('office');
  await expect(page.getByTestId('gfa-max')).toHaveText('10,000.00 m²');
  await expect(page.getByTestId('gfa-binding')).toHaveText('office tier');
  await page.getByTestId('building-type').selectOption('condo');
  await expect(page.getByTestId('gfa-max')).toHaveText('12,000.00 m²');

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
  await expect(page.getByTestId('gfa-max')).not.toHaveText('12,000.00 m²');
  const moved = await page.evaluate(() => window.__envelopeFixture!.ring()[2]);
  expect(Math.hypot(moved[0] - expected[0], moved[1] - expected[1])).toBeLessThan(0.5);
  expect(navigations).toBe(0);
  await page.getByTestId('map').screenshot({ path: 'test-results/g6-live.png' });
});

test('the live geometry and drag frames stay within budget', async ({ page }) => {
  await page.goto('./#fixture=L1');
  await expect(page.getByTestId('gfa-max')).toHaveText('16,200.00 m²');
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
  await expect(page.getByTestId('gfa-max')).not.toHaveText('16,200.00 m²');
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
  await page.goto('./#fixture=R1');
  await expect(page.getByRole('img', { name: '2D site plan and envelope footprint' })).toBeVisible();
  await expect(page.getByTestId('gfa-max')).toHaveText('12,000.00 m²');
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
  await page.goto('./#fixture=R1');
  await expect(page.getByTestId('map')).toHaveAttribute('data-basemap', 'openfreemap');
  await expect(page.getByRole('link', { name: '© OpenMapTiles' })).toBeAttached();
  await expect(page.getByTestId('gfa-max')).toHaveText('12,000.00 m²');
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
  await page.goto('./#fixture=L1');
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
  await expect(page.getByTestId('gfa-max')).toHaveText('16,200.00 m²');
  await page.getByTestId('road-width').fill('6');
  await expect(page.getByTestId('gfa-max')).toHaveText('9,999.99 m²');
});

test('a road width outside 1–100 m shows a warning and computes no envelope', async ({ page }) => {
  await page.goto('./#fixture=R1');
  await expect(page.getByTestId('gfa-max')).toHaveText('12,000.00 m²');
  const width = page.getByTestId('road-width');
  for (const bad of ['0.5', '150', '0', '-3']) {
    await width.fill(bad);
    await expect(page.getByTestId('road-width-warning')).toContainText('between 1 and 100 m');
    await expect(page.getByRole('alert')).toContainText('No envelope is computed');
    await expect(page.getByTestId('envelope-result')).toHaveCount(0);
  }
  for (const [ok, gfa] of [
    ['100', '12,000.00 m²'],
    ['1', '9,999.99 m²'],
    ['30', '12,000.00 m²'],
  ] as const) {
    await width.fill(ok);
    await expect(page.getByTestId('road-width-warning')).toHaveCount(0);
    await expect(page.getByTestId('gfa-max')).toHaveText(gfa);
  }
});

test('areas use one format everywhere and the floor-area cap equals FAR × the displayed plot area', async ({
  page,
}) => {
  await page.goto('./');
  await expect(page.getByTestId('gfa-max')).toBeVisible();
  const format = /^-?\d{1,3}(,\d{3})*\.\d{2} m²$/;
  const plot = await page.getByTestId('plot-area').innerText();
  const gfa = await page.getByTestId('gfa-max').innerText();
  expect(plot).toMatch(format);
  expect(gfa).toMatch(format);
  expect(await page.getByTestId('footprint-area').innerText()).toMatch(format);
  const equation = await page.getByTestId('gfa-equation').innerText();
  const [, far, shownPlot, product] = /^FAR ([\d.]+) × plot (.+ m²) = (.+ m²)$/.exec(equation)!;
  expect(shownPlot).toBe(plot);
  expect(product).toMatch(format);
  expect(num(product)).toBeCloseTo(Number(far) * num(plot), 6);
  if ((await page.getByTestId('gfa-binding').innerText()) === 'FAR') expect(gfa).toBe(product);
  // Every area in the checklist uses the same format (thousands separators, two decimals).
  await page.getByRole('button', { name: 'Designs', exact: true }).click();
  await expect(page.getByTestId('checklist-item').first()).toBeVisible();
  const areas = await page.locator('.check-values dd').allInnerTexts();
  // Check every area that appears anywhere in a value, including compound values such as the regime line.
  const shown = areas.flatMap((text) => [...text.matchAll(/(\S+) m²/g)].map((m) => m[1]));
  expect(shown.length).toBeGreaterThan(3);
  for (const value of shown) expect(`${value} m²`).toMatch(format);
  // The plot area in the checklist ("Building within plot") equals the Site panel's plot area.
  expect(areas).toContain(plot);
});

test('the floor-area block shows the binding limit and "FAR … × plot …" on separate lines, once', async ({
  page,
}) => {
  await page.goto('./');
  await expect(page.getByTestId('gfa-max')).toBeVisible();
  const block = page.locator('.primary-metric');
  for (const type of ['condo', 'office'] as const) {
    await page.getByTestId('building-type').selectOption(type);
    await expect(page.getByTestId('gfa-binding')).toHaveText(type === 'condo' ? 'FAR' : 'office tier');
    // innerText is the text as rendered, so labels that run together on screen would show up here.
    const text = await block.innerText();
    expect(text).not.toMatch(/FAR[ \t]*FAR/);
    expect(text.match(/FAR [\d.]+ × plot /g) ?? []).toHaveLength(1);
    const lines = text.split('\n').map((line) => line.trim());
    expect(
      lines.filter((line) => /^FAR [\d.]+ × plot [\d,]+\.\d{2} m² = [\d,]+\.\d{2} m²$/.test(line)),
    ).toHaveLength(1);
    expect(lines).toContain(`Binding limit: ${type === 'condo' ? 'FAR' : 'office tier'}`);
  }
});
