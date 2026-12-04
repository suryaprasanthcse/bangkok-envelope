// Loads the manifold-3d WASM module once. Works in Node (tests) and in a Web Worker.
import Module from 'manifold-3d';

export type ManifoldToplevel = Awaited<ReturnType<typeof Module>>;

let cached: Promise<ManifoldToplevel> | null = null;

export function loadManifold(wasmUrl?: string): Promise<ManifoldToplevel> {
  if (!cached) {
    cached = (async () => {
      const wasm = await Module(wasmUrl ? { locateFile: () => wasmUrl } : undefined);
      wasm.setup();
      return wasm;
    })();
  }
  return cached;
}
