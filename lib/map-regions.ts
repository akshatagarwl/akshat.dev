import { Schema } from 'effect';

export const MapRegionId = Schema.Literals(['world', 'taiwan', 'bali', 'siquijor', 'amritsar', 'manali']);
export type MapRegionId = typeof MapRegionId.Type;
type Bounds = [number, number, number, number];
export type MapRegion = {
  id: MapRegionId;
  label: string;
  archive: string;
  archiveKey: string;
  archiveMaxZoom: number;
  poster: string;
  posterAlt: string;
  bounds: Bounds;
  maxBounds: Bounds;
  minZoom: number;
};

const tripRegions = new Map<string, MapRegionId>([
  ['taiwan', 'taiwan'], ['bali', 'bali'], ['siquijor', 'siquijor'], ['amritsar', 'amritsar'],
  ['manali', 'manali'], ['world', 'world'],
  ['world-india', 'world'], ['world-indonesia', 'world'], ['world-philippines', 'world'], ['world-taiwan', 'world'],
]);

export function getMapRegion(tripId: string, explicit?: MapRegionId): MapRegion {
  return mapRegions[explicit ?? tripRegions.get(tripId) ?? 'taiwan'];
}

const countryRegions = new Map<string, MapRegionId>([
  ['world-indonesia', 'bali'], ['world-philippines', 'siquijor'], ['world-taiwan', 'taiwan'],
]);

/**
 * The camera's starting extent. The whole world shows the world; a country collection on the
 * world archive starts on its known regional extent, or the one containing its only pin.
 */
export function getMapOverviewRegion(tripId: string, region: MapRegion, singlePin?: readonly [number, number]): MapRegion {
  if (region.id !== 'world' || tripId === 'world') return region;
  const country = countryRegions.get(tripId);
  if (country) return mapRegions[country];
  if (!singlePin) return region;
  const [longitude, latitude] = singlePin;
  return Object.values(mapRegions).find(candidate => {
    if (candidate.id === 'world') return false;
    const [west, south, east, north] = candidate.maxBounds;
    return longitude >= west && longitude <= east && latitude >= south && latitude <= north;
  }) ?? region;
}

export const mapRegions: Record<MapRegionId, MapRegion> = {
  world: {
    id: 'world', label: 'World', archive: '/maps/world.pmtiles', archiveKey: 'world.pmtiles',
    poster: '/maps/world-overview.webp',
    posterAlt: 'OpenStreetMap basemap of the World with regional detail for visited places.',
    bounds: [-180, -60, 180, 80], maxBounds: [-180, -85, 180, 85], minZoom: -2,
    archiveMaxZoom: 13,
  },
  taiwan: {
    id: 'taiwan', label: 'Taiwan', archive: '/maps/taiwan.pmtiles', archiveKey: 'taiwan.pmtiles',
    poster: '/maps/taiwan-overview.webp',
    posterAlt: 'OpenStreetMap basemap of Taiwan and its surrounding coast.',
    bounds: [119.5, 21.7, 122.3, 25.4], maxBounds: [117, 20, 125, 27], minZoom: 5.7,
    archiveMaxZoom: 9,
  },
  bali: {
    id: 'bali', label: 'Bali', archive: '/maps/bali.pmtiles', archiveKey: 'bali.pmtiles',
    poster: '/maps/bali-overview.webp',
    posterAlt: 'OpenStreetMap basemap of Bali and its surrounding coast.',
    bounds: [114.4, -8.95, 115.75, -8.05], maxBounds: [114, -9.4, 116.2, -7.6], minZoom: 7,
    archiveMaxZoom: 9,
  },
  amritsar: {
    id: 'amritsar', label: 'Amritsar', archive: '/maps/amritsar.pmtiles', archiveKey: 'amritsar.pmtiles',
    poster: '/maps/amritsar-overview.webp',
    posterAlt: 'OpenStreetMap basemap of Amritsar and its surrounding area.',
    bounds: [74.80, 31.57, 74.97, 31.72], maxBounds: [74.75, 31.52, 75.02, 31.77], minZoom: 10,
    archiveMaxZoom: 13,
  },
  manali: {
    id: 'manali', label: 'Manali', archive: '/maps/manali.pmtiles', archiveKey: 'manali.pmtiles',
    poster: '/maps/manali-overview.webp',
    posterAlt: 'OpenStreetMap basemap of Manali and its surrounding area.',
    bounds: [77.12, 32.18, 77.23, 32.29], maxBounds: [77.08, 32.13, 77.28, 32.34], minZoom: 11,
    archiveMaxZoom: 13,
  },
  siquijor: {
    id: 'siquijor', label: 'Siquijor', archive: '/maps/siquijor.pmtiles', archiveKey: 'siquijor.pmtiles',
    poster: '/maps/siquijor-overview.webp',
    posterAlt: 'OpenStreetMap basemap of Siquijor and its surrounding coast.',
    bounds: [123.4, 9.05, 123.76, 9.3], maxBounds: [123.35, 8.95, 123.85, 9.4], minZoom: 9,
    archiveMaxZoom: 12,
  },
};
