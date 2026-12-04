import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// VITE_BASE lets the static build serve from a subpath (BLUEPRINT §12).
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['manifold-3d'] },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
