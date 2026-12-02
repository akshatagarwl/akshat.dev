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

/** The pinned Protomaps light style, pointed at this region's self-hosted archive, glyphs and sprites. */
export const regionStyle = (region: MapRegion) => ({
  style: styleUrl,
  transformStyle: (_previous: maplibre.StyleSpecification | undefined, next: maplibre.StyleSpecification): maplibre.StyleSpecification => {
    const source = next.sources['protomaps'];
    return {
      ...next,
      ...(next.glyphs === undefined ? {} : { glyphs: `${location.origin}${next.glyphs}` }),
      ...(typeof next.sprite === 'string' ? { sprite: `${location.origin}${next.sprite}` } : {}),
      sources: source?.type === 'vector'
        ? { protomaps: { ...source, url: `pmtiles://${region.archiveKey}`, maxzoom: region.archiveMaxZoom } }
        : next.sources,
    };
  },
});
