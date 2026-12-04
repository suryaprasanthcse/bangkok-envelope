import { defineConfig } from '@playwright/test';

const preview = process.env.PW_PREVIEW_DIR;
if (preview && !['dist', '.cache/release-preview-subpath'].includes(preview)) {
  throw new Error('Unrecognized release preview directory.');
}
const base = preview ? (process.env.VITE_BASE ?? '/') : '/';
const root = preview ? 'http://localhost:4173' : 'http://localhost:5173';
const url = root + base;

// Uses the system Edge (channel 'msedge') so no browser download is needed.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: url,
    channel: process.env.PW_CHANNEL ?? 'msedge',
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: preview ? `npm run preview -- --outDir ${preview}` : 'npx vite --port 5173 --strictPort',
    url,
    reuseExistingServer: !preview,
    timeout: 60_000,
  },
});
