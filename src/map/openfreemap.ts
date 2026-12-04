import type { Map, StyleSpecification } from 'maplibre-gl';

export const BASEMAP_ORIGIN = 'https://tiles.openfreemap.org';
const STYLE_URL = `${BASEMAP_ORIGIN}/styles/liberty`;
const TIMEOUT_MS = 5000;
const PREFIX = 'openfreemap:';
const CREDIT =
  '<a href="https://openfreemap.org/">OpenFreeMap</a> · ' +
  '<a href="https://openmaptiles.org/">© OpenMapTiles</a> · ' +
  '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>';

export function mapRequest(url: string) {
  const target = new URL(url, location.href);
  if (
    target.origin !== location.origin &&
    target.origin !== BASEMAP_ORIGIN &&
    target.protocol !== 'blob:' &&
    target.protocol !== 'data:'
  ) {
    throw new Error('The map requested an asset outside the approved provider.');
  }
  return { url };
}

function providerURL(url: string): string {
  if (new URL(url).origin !== BASEMAP_ORIGIN) throw new Error('Basemap asset is outside OpenFreeMap.');
  return url;
}

/** Add the public base layers beneath the committed context without replacing the map style. */
export function addOpenFreeMap(map: Map, state: (value: 'local' | 'loading' | 'openfreemap') => void) {
  const controller = new AbortController();
  const layers: string[] = [];
  const sources: string[] = [];
  const sprites: string[] = [];
  let glyphs = false;
  let active = true;
  let configured = false;
  let timer: ReturnType<typeof setTimeout>;

  function stop() {
    active = false;
    clearTimeout(timer);
    controller.abort();
    map.off('error', onError);
    map.off('sourcedata', onSource);
  }

  function fallback() {
    if (!active) return;
    stop();
    queueMicrotask(() => {
      if (!map.getStyle()) return;
      for (const id of layers.reverse()) if (map.getLayer(id)) map.removeLayer(id);
      for (const id of sources) if (map.getSource(id)) map.removeSource(id);
      for (const id of sprites) if (map.getSprite().some((sprite) => sprite.id === id)) map.removeSprite(id);
      if (glyphs) map.setGlyphs(null);
      state('local');
    });
  }

  function onError() {
    fallback();
  }

  function onSource() {
    if (!active || !configured || !sources.every((id) => map.isSourceLoaded(id))) return;
    clearTimeout(timer);
    state('openfreemap');
  }

  async function install() {
    state('loading');
    timer = setTimeout(fallback, TIMEOUT_MS);
    map.on('error', onError);
    map.on('sourcedata', onSource);
    try {
      const response = await fetch(STYLE_URL, { signal: controller.signal, redirect: 'error' });
      if (!response.ok) throw new Error('OpenFreeMap style was unavailable.');
      const style = (await response.json()) as StyleSpecification;
      if (!active) return;
      if (style.version !== 8 || !style.sources || !Array.isArray(style.layers))
        throw new Error('Invalid basemap style.');
      if (style.glyphs) {
        glyphs = true;
        map.setGlyphs(providerURL(style.glyphs));
      }
      if (typeof style.sprite === 'string') {
        sprites.push('default');
        map.addSprite('default', providerURL(style.sprite));
      } else if (Array.isArray(style.sprite)) {
        for (const sprite of style.sprite) {
          sprites.push(sprite.id);
          map.addSprite(sprite.id, providerURL(sprite.url));
        }
      }
      for (const [id, source] of Object.entries(style.sources)) {
        if (source.type !== 'vector') continue;
        const sourceId = PREFIX + id;
        const url = source.url && providerURL(source.url);
        const tiles = source.tiles?.map(providerURL);
        sources.push(sourceId);
        map.addSource(sourceId, {
          ...source,
          ...(url ? { url } : {}),
          ...(tiles ? { tiles } : {}),
          attribution: CREDIT,
        });
      }
      for (const layer of style.layers) {
        if (
          !('source' in layer) ||
          typeof layer.source !== 'string' ||
          layer['source-layer'] === 'building' ||
          layer.type === 'fill-extrusion' ||
          !sources.includes(PREFIX + layer.source)
        )
          continue;
        const id = PREFIX + layer.id;
        layers.push(id);
        // Keep the three-dimensional context independent of the public tile style.
        map.addLayer(
          { ...layer, id, source: PREFIX + layer.source },
          map.getLayer('ordinance-areas') ? 'ordinance-areas' : 'context-buildings',
        );
      }
      if (!sources.length || !layers.length) throw new Error('No usable vector basemap layers.');
      configured = true;
      onSource();
    } catch {
      fallback();
    }
  }

  void install();
  return stop;
}
