// Loaded lazily by the trip map mount, so MapLibre never runs on the server or on pages without a map.
import * as maplibre from 'maplibre-gl';
import { cubicBezier } from 'motion';
import { FileSource, PMTiles, Protocol } from 'pmtiles';
import styleUrl from '../../../data/map-style.json?url';
import type { MapRegion } from '../../../lib/map-regions.ts';

export { maplibre };

// Motion supplies the curve; MapLibre owns the camera and reduced-motion behavior.
export const cameraTransition = { duration: 650, easing: cubicBezier(0.22, 1, 0.36, 1), essential: false };

const protocol = new Protocol();
maplibre.addProtocol('pmtiles', protocol.tile);
maplibre.setWorkerUrl('/maps/maplibre-worker.mjs');
maplibre.setWorkerCount(1);

const archives = new Map<string, Promise<void>>();
/** Assets-only hosts need not implement Range requests, so each regional archive is fetched once. File names key PMTiles' cache. */
export function loadArchive(region: MapRegion): Promise<void> {
  const cached = archives.get(region.archive);
  if (cached) return cached;
  const loading = fetch(region.archive).then(async response => {
    if (!response.ok) throw new Error('Local basemap unavailable.');
    protocol.add(new PMTiles(new FileSource(new File([await response.arrayBuffer()], region.archiveKey))));
  }).catch((error: unknown) => {
    archives.delete(region.archive);
    throw error;
  });
  archives.set(region.archive, loading);
  return loading;
}

/** The world archive holds global tiles to zoom 4 and the regional archives' tiles from zoom 5. */
const WORLD_BASE_MAX_ZOOM = 4;
const WORLD_DETAIL_MIN_ZOOM = 5;

/**
 * The world map reads one archive through two sources: the global base overzooms everywhere, and a
 * detail source from zoom 5 draws the regional tiles over it, so zooming in outside the five regions
 * keeps the coarse world map instead of going blank.
 */
const worldDetailLayers = (layers: ReadonlyArray<maplibre.LayerSpecification>): Array<maplibre.LayerSpecification> =>
  layers.flatMap(layer => layer.type === 'background' ? [] : [{
    ...layer, id: `world-detail-${layer.id}`, source: 'regional-detail',
    minzoom: Math.max(WORLD_DETAIL_MIN_ZOOM, layer.minzoom ?? 0),
  }]);

/** The pinned Protomaps light style, pointed at this region's self-hosted archive, glyphs and sprites. */
export const regionStyle = (region: MapRegion) => ({
  style: styleUrl,
  transformStyle: (_previous: maplibre.StyleSpecification | undefined, next: maplibre.StyleSpecification): maplibre.StyleSpecification => {
    const source = next.sources['protomaps'];
    if (source?.type !== 'vector') return next;
    const archive = { ...source, url: `pmtiles://${region.archiveKey}` };
    const world = region.id === 'world';
    return {
      ...next,
      ...(next.glyphs === undefined ? {} : { glyphs: `${location.origin}${next.glyphs}` }),
      ...(typeof next.sprite === 'string' ? { sprite: `${location.origin}${next.sprite}` } : {}),
      sources: world
        ? {
          protomaps: { ...archive, maxzoom: WORLD_BASE_MAX_ZOOM },
          'regional-detail': { ...archive, minzoom: WORLD_DETAIL_MIN_ZOOM, maxzoom: region.archiveMaxZoom },
        }
        : { protomaps: { ...archive, maxzoom: region.archiveMaxZoom } },
      layers: world ? [...next.layers, ...worldDetailLayers(next.layers)] : next.layers,
    };
  },
});
