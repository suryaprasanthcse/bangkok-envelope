import { test, expect, type Page, type TestInfo } from '@playwright/test';
import axe from 'axe-core';
import { readFileSync } from 'node:fs';
import type { FeatureCollection, Geometry } from 'geojson';
import type { PlotInput, SiteContext } from '../../src/engine/types';
import { L1, R1 } from '../../src/geo/fixtures';
import { pointInPolygon } from '../../src/geo/polygon';
import { toLocal, toLonLat, type Vec2 } from '../../src/geo/projection';
import type {} from '../../src/map/test-hooks';
import { parseDisplayed as num } from '../../src/format';

test.beforeEach(async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/**', (route) => route.fulfill({ json: {} }));
});

async function ready(page: Page) {
  await page.goto('./#fixture=R1');
  await expect(page.getByTestId('gfa-max')).toHaveText('12,000.00 m²');
  await expect(page.getByTestId('map')).toHaveAttribute('data-draw-ready', 'true');
  await page.waitForFunction(() => !!window.__envelopeFixture?.projectVertex(0));
}

function at(origin: Vec2, width = 30, type: PlotInput['type'] = 'condo', shape = R1): PlotInput {
  return {
    ring: shape.map(([x, y]) => [origin[0] + x, origin[1] + y]),
    edges: shape.map((_, i) => (i === 0 ? { kind: 'road', roadId: 'scenario' } : { kind: 'private' })),
    roads: [
      { id: 'scenario', name: 'Scenario Road', rowWidth: width, continuesThrough: true, l2Listed: false },
    ],
    type,
  };
}

async function place(page: Page, input: PlotInput, site: SiteContext | 'committed' = 'committed') {
  const sequence = await page.getByTestId('envelope-result').getAttribute('data-sequence');
  await page.evaluate(({ input, site }) => window.__envelopeFixture!.loadPlot(input, site), { input, site });
  await expect(page.getByTestId('envelope-result')).not.toHaveAttribute('data-sequence', sequence!);
}

type MapControls = {
  jumpTo(options: { center: Vec2; zoom: number; pitch?: number; bearing?: number }): void;
};
async function centerMap(page: Page, center: Vec2, zoom = 17) {
  await page.evaluate(
    ({ center, zoom }) => {
      (window as Window & { __map?: MapControls }).__map!.jumpTo({ center, zoom, pitch: 0, bearing: 0 });
    },
    { center, zoom },
  );
}

function picture(page: Page, info: TestInfo, caption: string) {
  return page.screenshot({ path: info.outputPath(`${caption}.png`), fullPage: true });
}

const layers = JSON.parse(readFileSync('public/data/special-areas.geojson', 'utf8')) as FeatureCollection<
  Geometry,
  Record<string, unknown>
>;

function interior(selector: (p: Record<string, unknown>) => boolean, preferred?: Vec2): Vec2 {
  const regions = layers.features
    .filter(({ geometry, properties }) => geometry && selector(properties))
    .flatMap(({ geometry }) =>
      geometry.type === 'Polygon'
        ? [geometry.coordinates]
        : geometry.type === 'MultiPolygon'
          ? geometry.coordinates
          : [],
    );
  const polygons = regions.map((polygon) => polygon.map((ring) => ring.map((p): Vec2 => [p[0], p[1]])));
  const all = polygons.flat(2);
  const xs = all.map(([x]) => x);
  const ys = all.map(([, y]) => y);
  const search: { point: Vec2; distance: number }[] = [];
  for (let y = Math.min(...ys); y < Math.max(...ys); y += 0.00008) {
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.00008) {
      if (polygons.some((rings) => pointInPolygon([x, y], rings)))
        search.push({
          point: [x, y],
          distance: preferred ? Math.hypot(x - preferred[0], y - preferred[1]) : 0,
        });
    }
  }
  return search.sort((a, b) => a.distance - b.distance)[0].point;
}

test('drawing L1 by clicking plot corners shows the soi envelope', async ({ page }, info) => {
  await ready(page);
  const origin = await page.evaluate(() => window.__envelopeFixture!.ring()[0]);
  await centerMap(page, toLonLat([origin[0] + 29, origin[1] + 28]), 19.55);
  const corners: Vec2[] = L1.map(([x, y]) => [origin[0] + x, origin[1] + y]);
  const screen = await page.evaluate(
    (points) => points.map((point) => window.__envelopeFixture!.projectPoint(point)!),
    corners,
  );
  const map = (await page.getByTestId('map').boundingBox())!;
  await page.getByRole('button', { name: 'Draw plot' }).click();
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window & { __draw?: { getMode(): string } }).__draw?.getMode()),
    )
    .toBe('polygon');
  for (const point of [...screen, screen[0]]) {
    await page.mouse.move(map.x + point.x, map.y + point.y);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    await page.mouse.click(map.x + point.x, map.y + point.y);
  }
  await expect.poll(() => page.evaluate(() => window.__envelopeFixture!.ring().length)).toBe(6);
  await page.getByLabel('Edge category').selectOption('road');
  await page.getByTestId('road-width').fill('6');
  await expect(page.getByTestId('gfa-max')).toHaveText('9,999.99 m²');
  const footprint = num(await page.getByTestId('footprint-area').innerText());
  expect(Math.abs(footprint - 2017.93) / 2017.93).toBeLessThan(0.005);
  const overview = toLonLat([origin[0] + 29, origin[1] + 28]);
  await page.evaluate((center) => {
    (window as Window & { __map?: MapControls }).__map!.jumpTo({
      center,
      zoom: 17.25,
      pitch: 48,
      bearing: 75,
    });
  }, overview);
  await picture(page, info, 'l-shape-soi');
});

test('real riverside overlap shows the red warning and the provisional envelope step', async ({
  page,
}, info) => {
  await ready(page);
  const center = interior((p) => p.band === 'riverside-15-45', [100.5106, 13.724]);
  const [x, y] = toLocal(center);
  await place(page, at([x - 19, y - 19]));
  await centerMap(page, center);
  const warning = page.getByTestId('riverside-warning');
  await expect(warning).toBeVisible();
  await expect(warning).toHaveClass(/severe/);
  const caps = page.getByRole('button', { name: /E6.*Special-area caps/ });
  await expect(caps).toContainText('Provisional');
  await caps.click();
  await page.getByLabel('Special areas on map').check();
  await picture(page, info, 'riverside');
  await warning.getByRole('checkbox').uncheck();
  await expect(caps).not.toContainText('Provisional');
});

test('the default inland plot shows no riverside or planned-road label on E1 (D-044)', async ({ page }, info) => {
  await page.goto('./');
  await expect(page.getByTestId('gfa-max')).toBeVisible();
  await expect(page.getByTestId('riverside-warning')).toHaveCount(0);
  const steps = page.locator('ol.step-list button');
  await expect(steps).toHaveCount(9);
  await expect(page.locator('ol.step-list')).not.toContainText('Provisional');
  const e1 = page.getByRole('button', { name: /E1.*No-build strips/ });
  await e1.click();
  const description = page.locator('.step-description');
  await expect(description).toContainText('E1 · No-build strips');
  await expect(description).not.toContainText(/provisional/i);
  await expect(description).not.toContainText(/\bSA2\b|\bZ10\b/);
  await picture(page, info, 'default-e1');
});

test('concepts that are not shown are listed with their reason (D-044)', async ({ page }, info) => {
  await ready(page);
  const [x, y] = await page.evaluate(() => window.__envelopeFixture!.ring()[0]);
  const narrow: Vec2[] = [
    [0, 0],
    [28, 0],
    [28, 60],
    [0, 60],
  ];
  await place(page, at([x, y], 30, 'condo', narrow));
  const dropped = await page.evaluate(() => window.__envelopeFixture!.result()!.issues);
  expect(dropped.map(({ id }) => id)).toContain('G1');
  await page.getByRole('button', { name: 'Designs', exact: true }).click();
  const lines = page.getByTestId('design-issue');
  await expect(lines).toHaveCount(dropped.length);
  for (const issue of dropped) {
    await expect(lines.filter({ hasText: issue.name })).toHaveText(`${issue.name}: not shown, ${issue.reason}.`);
  }
  await expect(lines.filter({ hasText: 'Tower on podium' })).toContainText(
    'Tower on podium: not shown, fails Continuous front open space',
  );
  await expect(page.locator('.concept-grid button')).toHaveCount(2);
  await picture(page, info, 'designs-not-shown');
});

test('Taksin and Krung Thonburi warnings follow their geography', async ({ page }, info) => {
  await ready(page);
  const taksin = interior((p) => p.kind === 'taksin' && p.zone === 1, [100.4931, 13.7263]);
  const [tx, ty] = toLocal(taksin);
  await place(page, at([tx - 20, ty - 25]));
  await centerMap(page, taksin);
  await expect(page.getByTestId('taksin-warning')).toContainText('17 m cap');
  await expect(page.getByTestId('outside-zone-warning')).toBeVisible();
  expect(num(await page.getByTestId('maximum-height').innerText())).toBeLessThanOrEqual(17.05);
  await picture(page, info, 'taksin-and-outside-zone');
  const krung = interior((p) => p.code === '6.23', [100.5039, 13.7209]);
  const [kx, ky] = toLocal(krung);
  await place(page, at([kx - 20, ky - 25]));
  await centerMap(page, krung);
  await expect(page.getByTestId('krung-thonburi-warning')).toContainText('text is unread');
  await expect(page.getByTestId('taksin-warning')).toHaveCount(0);
  await picture(page, info, 'krung-thonburi');
});

test('office zoning tier follows the 500 m platform exception', async ({ page }, info) => {
  await ready(page);
  const [x, y] = await page.evaluate(() => window.__envelopeFixture!.ring()[0]);
  const station: SiteContext = {
    stations: [
      {
        operating: true,
        location: [x + 800, y + 10],
        platforms: [
          {
            kind: 'line',
            line: [
              [x + 640, y],
              [x + 640, y + 40],
            ],
          },
        ],
      },
    ],
  };
  await place(page, at([x, y], 6, 'office'), station);
  await expect(page.getByTestId('office-tier')).toHaveText('1,000.00 m²');
  await page.getByRole('button', { name: 'Designs', exact: true }).click();
  await expect(page.getByTestId('eia-status')).toContainText('Below thresholds');
  await picture(page, info, 'office-600m');
  await page.getByRole('button', { name: 'Site & envelope', exact: true }).click();
  await place(page, at([x + 101, y], 6, 'office'), station);
  await expect(page.getByTestId('office-tier')).toHaveText('10,000.00 m²');
  await expect(page.getByTestId('gfa-max')).toHaveText('9,999.99 m²');
  await picture(page, info, 'office-499m');
});

test('design totals, clauses, statuses and EIA are visible and the tablet view passes axe', async ({
  page,
}, info) => {
  await ready(page);
  expect(
    await page.evaluate(() => window.__envelopeFixture!.result()!.designs[0].totals.units),
  ).toBeGreaterThanOrEqual(80);
  await page.getByRole('button', { name: 'Designs', exact: true }).click();
  const checks = page.getByTestId('checklist-item');
  expect(await checks.count()).toBeGreaterThan(10);
  for (const check of await checks.all()) {
    await expect(check).toContainText(/(?:Pass|Fail|Not checked|Information)/);
    await expect(check.locator('footer')).toContainText(/S\d+/);
    await expect(check.locator('footer')).toContainText(/Verified|Inferred|Assumed/);
    await expect(check.locator('p')).not.toBeEmpty();
  }
  await expect(page.getByTestId('eia-status')).toContainText('Triggered');
  await page.getByLabel('Show this design in 3D').check();
  await page.getByText('Floor areas by use', { exact: true }).click();
  await expect(page.getByRole('table', { name: /Concept floor programme/ })).toBeVisible();
  await expect(page.getByTestId('edges-road-setback')).toContainText('Edge 1');
  await expect(page.getByTestId('check-basis').first()).toContainText(/Depends on/);
  await picture(page, info, 'designs-and-checklist');
  await page.setViewportSize({ width: 768, height: 900 });
  await page.addScriptTag({ content: axe.source });
  for (const label of ['Site & envelope', 'Rules', 'Designs']) {
    await page.getByRole('button', { name: label, exact: true }).click();
    const critical = await page.evaluate(async () => {
      const engine = (
        window as Window & { axe?: { run(): Promise<{ violations: { id: string; impact: string }[] }> } }
      ).axe;
      return (await engine!.run()).violations
        .filter(({ impact }) => impact === 'critical')
        .map(({ id }) => id);
    });
    expect(critical, `${label} critical axe findings`).toEqual([]);
  }
  await page.getByRole('button', { name: 'Rules', exact: true }).click();
  const farRule = page.locator('details[data-rule-id="Z1"]');
  await farRule.locator('summary').click();
  await expect(farRule.locator('blockquote[lang="th"]').first()).toBeVisible();
  await picture(page, info, 'tablet-rules');
});
