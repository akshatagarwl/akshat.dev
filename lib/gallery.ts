import { tripMedia, type Trip } from './trips.ts';

export const galleryCountries = [
  { id: 'india', name: 'India' },
  { id: 'indonesia', name: 'Indonesia' },
  { id: 'philippines', name: 'Philippines' },
  { id: 'taiwan', name: 'Taiwan' },
] as const;

export type GalleryCountry = typeof galleryCountries[number]['id'];
export type GalleryFilter = 'all' | GalleryCountry;

const tripCountries: Readonly<Record<string, GalleryCountry>> = {
  taiwan: 'taiwan',
  bali: 'indonesia',
  siquijor: 'philippines',
  amritsar: 'india',
  manali: 'india',
};

/**
 * One map's worth of approved trips: every trip, or the trips in one country. Media keep their own
 * place, date and GPS; stop ids are prefixed by trip so they stay unique. The collection's `month`
 * only satisfies the Trip schema (the newest selected trip's) and the world map never shows it.
 */
export function galleryTrip(trips: ReadonlyArray<Trip>, country: GalleryFilter = 'all'): Trip | undefined {
  const mediaIds = new Set<string>();
  for (const item of trips.flatMap(tripMedia)) {
    if (mediaIds.has(item.id)) throw new Error(`Gallery media ids must be globally unique: ${item.id}`);
    mediaIds.add(item.id);
  }
  const selected = trips.filter(trip => country === 'all' || tripCountries[trip.id] === country);
  const [first] = selected;
  if (!first) return undefined;
  const [stop, ...stops] = selected.flatMap(trip => trip.stops.map(item => ({
    ...item, id: `${trip.id}-${item.id}`, date: item.date ?? trip.month,
  })));
  if (!stop) return undefined;
  return {
    id: country === 'all' ? 'world' : `world-${country}`,
    title: country === 'all' ? 'World' : galleryCountries.find(item => item.id === country)?.name ?? country,
    month: first.month,
    cover: first.cover,
    stops: [stop, ...stops],
    ...(selected.some(trip => trip.draft === true) ? { draft: true } : {}),
  };
}
