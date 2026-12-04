// G0.3: smoke test. The page loads, the map canvas is non-empty, the worker returns
// the spike geometry, the editable polygon exists, and there are no console errors.
import { expect, test } from '@playwright/test';
import { parseDisplayed } from '../../src/format';

test('P0 skeleton loads with map, box, polygon and worker geometry', async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/**', (route) => route.fulfill({ json: {} }));
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto('/');
  await expect(page.getByTestId('worker-status')).toHaveText('ready', { timeout: 30_000 });

  // Worker numbers equal the Node spike (A2, A5).
  const r1 = parseFloat((await page.getByTestId('spike-r1').textContent()) ?? '');
  const l1 = parseFloat((await page.getByTestId('spike-l1').textContent()) ?? '');
  const h1 = parseFloat((await page.getByTestId('spike-h1').textContent()) ?? '');
  const h2 = parseFloat((await page.getByTestId('spike-h2').textContent()) ?? '');
  expect(Math.abs(r1 - 1064.0) / 1064.0).toBeLessThanOrEqual(0.005);
  expect(Math.abs(l1 - 1411.73) / 1411.73).toBeLessThanOrEqual(0.005);
  expect(Math.abs(h1 - 72.0)).toBeLessThanOrEqual(0.05);
  expect(Math.abs(h2 - 148.0)).toBeLessThanOrEqual(0.05);

  // Terra Draw polygon: R1 placed at the site origin keeps 2,000 m².
  await expect(page.getByTestId('plot-area')).toHaveText(/^\d/);
  const plot = parseDisplayed((await page.getByTestId('plot-area').textContent()) ?? '');
  expect(Math.abs(plot - 2000) / 2000).toBeLessThan(1e-4);

  // Let the map draw, then check the canvas is not blank (count distinct colours).
  await page.waitForFunction(() => {
    const m = (window as unknown as { __map?: { loaded(): boolean } }).__map;
    return !!m && m.loaded();
  });
  await page.waitForTimeout(500);
  const png = await page.getByTestId('map').screenshot();
  const distinct = await page.evaluate(async (b64) => {
    const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob();
    const bmp = await createImageBitmap(blob);
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = c.getContext('2d')!;
    ctx.drawImage(bmp, 0, 0);
    const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
    const set = new Set<number>();
    for (let i = 0; i < d.length; i += 16) set.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    return set.size;
  }, png.toString('base64'));
  expect(distinct).toBeGreaterThan(20);

  await page.screenshot({ path: 'test-results/p0-smoke.png' });
  expect(errors).toEqual([]);
});
