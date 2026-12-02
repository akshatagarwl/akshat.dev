import { Schema } from 'effect';

// Videos too large for static assets are served from the public R2 bucket on this origin.
export const MEDIA_ORIGIN = 'https://media.akshat.dev';

const escaped = (value: string) => value.replaceAll('.', '\\.');
const localPath = (extensions: string) => new RegExp(`^/travels/(?:[a-z0-9-]+/)+[a-z0-9-]+\\.(?:${extensions})$`);
const hostedPath = (extension: string) => new RegExp(`^(?:${escaped(MEDIA_ORIGIN)})?/travels/(?:[a-z0-9-]+/)+[a-z0-9-]+\\.${extension}$`);

const Text = Schema.String.check(Schema.makeFilter((value: string) => value.trim().length > 0 || 'expected nonempty text'));
const Slug = Schema.String.check(Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/));
const Month = Schema.String.check(Schema.isPattern(/^\d{4}-(0[1-9]|1[0-2])$/));
const realDate = (value: string) => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value) || 'expected a real YYYY-MM-DD date';
};
const Day = Schema.String.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/), Schema.makeFilter(realDate));
const Dimension = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 12000 }));
const Longitude = Schema.Finite.check(Schema.isBetween({ minimum: -180, maximum: 180 }));
const Latitude = Schema.Finite.check(Schema.isBetween({ minimum: -85, maximum: 85, exclusiveMinimum: true, exclusiveMaximum: true }));
const Caption = Schema.optional(Schema.NullOr(Text));

/** An original, finite longitude/latitude pair captured by the camera. */
export const RecordedGps = Schema.Tuple([Longitude, Latitude]);
export type RecordedGps = typeof RecordedGps.Type;

export const OriginalPhoto = Schema.Struct({
  src: Schema.String.check(Schema.isPattern(localPath('webp'))), width: Dimension, height: Dimension,
});
export const OriginalVideo = Schema.Struct({
  src: Schema.String.check(Schema.isPattern(hostedPath('mp4'))), width: Dimension, height: Dimension,
  mime: Schema.String.check(Schema.isPattern(/^video\/mp4; codecs="[A-Za-z0-9.]+"$/)),
});

export const TripPhoto = Schema.Struct({
  id: Slug,
  src: Schema.String.check(Schema.isPattern(localPath('webp|avif|jpg|png'))),
  alt: Text, width: Dimension, height: Dimension,
  caption: Caption,
  gps: Schema.optional(RecordedGps),
  original: Schema.optional(OriginalPhoto),
});
export type TripPhoto = typeof TripPhoto.Type;

export const VideoPosition = Schema.Tuple([Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)), Longitude, Latitude]);
export type VideoPosition = typeof VideoPosition.Type;

const orderedTrack = (track: ReadonlyArray<VideoPosition>) =>
  track.every((point, index) => index === 0 || point[0] > (track[index - 1]?.[0] ?? Infinity)) || 'expected ordered samples';

export const TripVideo = Schema.Struct({
  id: Slug,
  src: Schema.String.check(Schema.isPattern(hostedPath('mp4'))),
  poster: Schema.String.check(Schema.isPattern(localPath('webp'))),
  title: Text, width: Dimension, height: Dimension,
  duration: Schema.Finite.check(Schema.isGreaterThan(0)),
  caption: Caption,
  captions: Schema.optional(Schema.String.check(Schema.isPattern(localPath('vtt')))),
  track: Schema.optional(Schema.Array(VideoPosition).check(Schema.isBetweenLength(2, 10000), Schema.makeFilter(orderedTrack))),
  gps: Schema.optional(RecordedGps),
  original: Schema.optional(OriginalVideo),
}).check(Schema.makeFilter(video =>
  (video.track ?? []).every(point => point[0] <= video.duration) || 'Recorded GPS must stay within the video.'));
export type TripVideo = typeof TripVideo.Type;

export const TripStop = Schema.Struct({
  id: Slug,
  place: Text,
  date: Schema.optional(Day),
  location: Schema.optional(RecordedGps),
  locationNote: Schema.optional(Text),
  note: Schema.optional(Text),
  photos: Schema.Array(TripPhoto),
  videos: Schema.optional(Schema.Array(TripVideo)),
}).check(Schema.makeFilter(stop => stop.photos.length + (stop.videos?.length ?? 0) > 0 || 'Stops need at least one photo or video.'));
export type TripStop = typeof TripStop.Type;

const mediaIds = (stops: ReadonlyArray<TripStop>) =>
  stops.flatMap(stop => [...stop.photos.map(photo => photo.id), ...(stop.videos ?? []).map(video => video.id)]);
const unique = (values: ReadonlyArray<string>) => new Set(values).size === values.length;

export const Trip = Schema.Struct({
  id: Slug,
  title: Text,
  month: Month,
  cover: TripPhoto,
  stops: Schema.NonEmptyArray(TripStop),
  draft: Schema.optional(Schema.Boolean),
}).check(
  Schema.makeFilter(trip => unique(trip.stops.map(stop => stop.id)) || 'Stop ids must be unique.'),
  Schema.makeFilter(trip => unique(mediaIds(trip.stops)) || 'Media ids must be unique within a trip.'),
  Schema.makeFilter(trip => trip.stops.some(stop =>
    stop.photos.some(photo => photo.id === trip.cover.id && photo.src === trip.cover.src)
    || (stop.videos ?? []).some(video => video.id === trip.cover.id && video.poster === trip.cover.src))
    || 'The cover must be a photograph in the trip.'),
);
export type Trip = typeof Trip.Type;

export const Trips = Schema.Array(Trip).check(Schema.makeFilter(trips => unique(trips.map(trip => trip.id)) || 'Trip ids must be unique.'));

/** Local, reviewed content only, decoded at the build boundary. Newest month first. */
export function parseTrips(value: unknown): ReadonlyArray<Trip> {
  return Schema.decodeUnknownSync(Trips)(value).toSorted((a, b) => b.month.localeCompare(a.month));
}

type MediaContext = { readonly id: string; readonly stopId: string; readonly place: string; readonly date: string; readonly gps: RecordedGps | undefined };
export type TripMapItem =
  | MediaContext & { readonly kind: 'photo'; readonly media: TripPhoto }
  | MediaContext & { readonly kind: 'video'; readonly media: TripVideo };

/** All photos and videos in date order; items on the same date keep their record order. */
export function tripMedia(trip: Trip): ReadonlyArray<TripMapItem> {
  return trip.stops.flatMap((stop): ReadonlyArray<TripMapItem> => {
    const context = { stopId: stop.id, place: stop.place, date: stop.date ?? trip.month };
    return [
      ...stop.photos.map(media => ({ ...context, id: media.id, gps: media.gps, kind: 'photo' as const, media })),
      ...(stop.videos ?? []).map(media => ({ ...context, id: media.id, gps: media.gps, kind: 'video' as const, media })),
    ];
  }).toSorted((first, second) => first.date.localeCompare(second.date));
}

export const mediaDescription = (item: TripMapItem) => item.kind === 'photo' ? item.media.alt : item.media.title;
export const mediaHref = (item: TripMapItem) => item.media.original?.src ?? item.media.src;

export function videoDuration(seconds: number) {
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** Interpolate only adjacent recorded samples; never bridge a GPS outage. */
export function videoPosition(track: ReadonlyArray<VideoPosition> | undefined, time: number): RecordedGps | undefined {
  const first = track?.[0];
  if (!track || !first || !Number.isFinite(time) || time < first[0]) return undefined;
  const next = track.findIndex(point => point[0] > time);
  if (next === -1) {
    const last = track.at(-1);
    return last && time - last[0] <= 1.5 ? [last[1], last[2]] : undefined;
  }
  const a = track[next - 1], b = track[next];
  if (!a || !b) return undefined;
  if (time === a[0]) return [a[1], a[2]];
  if (b[0] - a[0] > 5) return undefined;
  const t = (time - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function tripDate(date: string) {
  return new Intl.DateTimeFormat('en-GB', date.length === 10
    ? { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }
    : { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date.length === 7 ? `${date}-01` : date}T00:00:00Z`));
}

export function photoSrcSet(photo: TripPhoto) {
  return photo.src.endsWith('-1800.webp')
    ? [640, 1280, 1800].map(width => `${photo.src.replace('-1800.webp', `-${width}.webp`)} ${width}w`).join(', ')
    : undefined;
}
