import { Schema } from 'effect';

const Text = Schema.String.check(Schema.makeFilter((value: string) => value.trim().length > 0 || 'expected nonempty text'));

export const TravelPhoto = Schema.Struct({
  src: Schema.String.check(Schema.isPattern(/^\/travels\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp|avif)$/)),
  alt: Text,
  caption: Schema.optional(Text),
});
export type TravelPhoto = typeof TravelPhoto.Type;

export const Terrain = Schema.Literals(['mountain', 'coast', 'trail', 'city']);
export type Terrain = typeof Terrain.Type;

export const TravelStop = Schema.Struct({
  id: Schema.String.check(Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)),
  date: Schema.String.check(Schema.isPattern(/^\d{4}-(0[1-9]|1[0-2])$/)),
  place: Text,
  region: Schema.optional(Text),
  note: Schema.optional(Text),
  terrain: Schema.optional(Terrain),
  photos: Schema.optional(Schema.Array(TravelPhoto)),
});
export type TravelStop = typeof TravelStop.Type;

const Travels = Schema.Array(TravelStop).check(Schema.makeFilter(stops =>
  new Set(stops.map(stop => stop.id)).size === stops.length || 'Each travel needs a unique, lowercase slug id.'));

/** Trusted local content, validated at build time; no public write endpoint. */
export function parseTravels(value: unknown): ReadonlyArray<TravelStop> {
  return Schema.decodeUnknownSync(Travels)(value).toSorted((a, b) => b.date.localeCompare(a.date));
}

export function travelDate(date: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}-01T00:00:00Z`));
}
