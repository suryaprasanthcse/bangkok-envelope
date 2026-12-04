// MapLibre 6 loads its worker from a separate module next to its main file. Vite's
// dependency pre-bundling moves the main file, so point MapLibre at the worker explicitly.
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

setWorkerUrl(workerUrl);
