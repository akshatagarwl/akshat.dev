import { describe, expect, test } from 'bun:test';
import records from '../data/trips.json';
import { galleryCountries, galleryTrip } from '../lib/gallery';
import { parseTrips, Trip, tripMedia } from '../lib/trips';
import { Schema } from 'effect';

const trips = parseTrips(records);
const collection = (country?: Parameters<typeof galleryTrip>[1]) => {
  const found = galleryTrip(trips, country);
  if (!found) throw new Error(`No collection for ${country ?? 'all'}`);
  return found;
};

describe('world gallery collections', () => {
  test('combines every original media item without changing capture facts', () => {
    const before = JSON.stringify(trips);
    const world = collection();
    const expected = trips.flatMap(trip => tripMedia(trip));
    const actual = tripMedia(world);
    expect(actual).toHaveLength(expected.length);
    expect(new Set(world.stops.map(stop => stop.id)).size).toBe(world.stops.length);
    expect(actual.map(item => item.date)).toEqual(actual.map(item => item.date).toSorted());
    for (const source of expected) {
      const item = actual.find(candidate => candidate.id === source.id);
      expect(item?.media).toBe(source.media);
      expect(item?.gps).toEqual(source.gps);
      expect(item?.place).toBe(source.place);
      expect(item?.date).toBe(source.date);
    }
    expect(JSON.stringify(trips)).toBe(before);
  });

  test('every collection is a valid Trip for the map component', () => {
    for (const country of ['all', ...galleryCountries.map(item => item.id)] as const) {
      expect(() => Schema.decodeUnknownSync(Trip)(collection(country))).not.toThrow();
    }
  });

  test('groups the five existing galleries into four explicit countries', () => {
    const counts = { india: 2, indonesia: 2, philippines: 1, taiwan: 9 };
    for (const country of galleryCountries) {
      const found = collection(country.id);
      expect(found.title).toBe(country.name);
      expect(found.id).toBe(`world-${country.id}`);
      expect(tripMedia(found)).toHaveLength(counts[country.id]);
    }
  });

  test('keeps the unlocated Bali photo without inventing a pin', () => {
    const bali = trips.find(trip => trip.id === 'bali');
    const source = bali && tripMedia(bali).find(item => !item.gps);
    expect(source).toBeDefined();
    expect(tripMedia(collection()).find(item => item.id === source?.id)?.gps).toBeUndefined();
    expect(tripMedia(collection('indonesia')).find(item => item.id === source?.id)?.media).toBe(source?.media);
  });

  test('propagates private draft status and returns nothing for no trips', () => {
    const [first] = trips;
    expect(first).toBeDefined();
    if (first) expect(galleryTrip([{ ...first, draft: true }])?.draft).toBe(true);
    expect(galleryTrip([])).toBeUndefined();
  });

  test('does not infer a country for an unknown trip', () => {
    const [first] = trips;
    if (!first) throw new Error('No approved trips.');
    const unknown = { ...first, id: 'unassigned' };
    expect(galleryTrip([unknown])?.stops.length).toBe(unknown.stops.length);
    for (const country of galleryCountries) expect(galleryTrip([unknown], country.id)).toBeUndefined();
  });
});
