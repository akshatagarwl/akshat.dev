import { Effect, Queue, Schema, Stream } from 'effect';
import type { Feature, MultiLineString } from 'geojson';
import { Mount } from 'effect/ui';
import type * as Maplibre from 'maplibre-gl';
import { getMapOverviewRegion, getMapRegion, MapRegionId, type MapRegion } from '../../../lib/map-regions.ts';
import { Trip, tripDate, tripMedia, videoPosition, type RecordedGps, type TripMapItem } from '../../../lib/trips.ts';

export const MapEvent = Schema.Union([
  Schema.TaggedStruct('Ready', {}),
  Schema.TaggedStruct('Failed', {}),
  Schema.TaggedStruct('PressedPin', { id: Schema.String }),
  Schema.TaggedStruct('ClosedPopup', {}),
]);
export type MapEvent = typeof MapEvent.Type;

export const MapArgs = {
  trip: Trip,
  region: MapRegionId,
  /** The selected pin or card, which the camera reveals and the popup describes. */
  selected: Schema.NullOr(Schema.String),
  /** Media is open: any selection transition stops underneath it. */
  viewing: Schema.Boolean,
  modal: Schema.Boolean,
  /** The video playing in the small in-map player, whose recorded track is drawn. */
  video: Schema.NullOr(Schema.String),
  playbackTime: Schema.Number,
  fitRequests: Schema.Number,
};
type Args = Schema.Struct.Type<typeof MapArgs>;

type Library = typeof import('./maplibre.ts');
type Located = TripMapItem & { readonly gps: RecordedGps };
const isLocated = (item: TripMapItem): item is Located => item.gps !== undefined;
const lngLat = (gps: RecordedGps): [number, number] => [gps[0], gps[1]];
type View = { center: Maplibre.LngLatLike; zoom: number; bearing: number; pitch: number; padding: Maplibre.PaddingOptions };

const pinLabel = (item: Located) =>
  `${item.place}, ${tripDate(item.date)}: ${item.kind === 'photo' ? item.media.alt : item.media.title}`;

const element = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, attributes: Readonly<Record<string, string>> = {}) => {
  const node = document.createElement(tag);
  node.className = className;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
};

/** A MapLibre map with standard markers, popup, controls and route layer; the component owns every decision. */
function createTripMap(lib: Library, container: HTMLElement, trip: Trip, region: MapRegion, initial: Args, emit: (event: MapEvent) => void) {
  const { maplibre, cameraTransition } = lib;
  const media = tripMedia(trip);
  const located = media.filter(isLocated);
  const overview = getMapOverviewRegion(trip.id, region, located.length === 1 ? located[0]?.gps : undefined);
  // The whole world fits the world, not its pins; a country collection fits its pins as a trip does.
  const wholeWorld = region.id === 'world' && trip.id === 'world';
  const stage = container.closest('.trip-map-stage');
  let args = initial;
  let previousView: View | null = null;
  let loaded = false;

  const map = new maplibre.Map({
    container, ...lib.regionStyle(region),
    transformRequest: url => ({ url: url.replaceAll('@', '%40') }),
    bounds: overview.bounds, maxBounds: region.maxBounds, minZoom: region.minZoom, maxZoom: 17,
    scrollZoom: false, touchZoomRotate: false, dragRotate: false, doubleClickZoom: false,
    cooperativeGestures: true, fadeDuration: 0, renderWorldCopies: false,
  });
  map.addControl(new maplibre.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibre.ScaleControl(), 'bottom-left');

  const recordCamera = () => {
    if (!trip.draft) return;
    const center = map.getCenter(), padding = map.getPadding(), canvas = map.getCanvas();
    canvas.dataset['cameraMoving'] = String(map.isMoving());
    canvas.dataset['camera'] = JSON.stringify([
      center.lng, center.lat, map.getZoom(), map.getBearing(), map.getPitch(),
      padding.top, padding.bottom, padding.left, padding.right,
    ].map(value => Number((value ?? 0).toFixed(7))));
  };

  const pins = new Map(located.map(item => {
    const pin = element('button', 'map-exact-pin', {
      type: 'button', 'data-slot': 'button', 'data-media-id': item.id, 'data-longitude': String(item.gps[0]),
      'data-latitude': String(item.gps[1]), 'data-kind': item.kind, 'aria-label': pinLabel(item), 'aria-pressed': 'false',
      ...(region.id === 'taiwan' ? {} : { title: `${item.place}, ${tripDate(item.date)}` }),
    });
    pin.addEventListener('click', () => emit({ _tag: 'PressedPin', id: item.id }));
    // MapLibre positions the wrapper, as react-map-gl's Marker did, so the button keeps its own styles.
    const marker = document.createElement('div');
    marker.append(pin);
    new maplibre.Marker({ element: marker, anchor: 'center' }).setLngLat(lngLat(item.gps)).addTo(map);
    return [item.id, pin] as const;
  }));

  const positionDot = element('span', 'video-position-marker', { role: 'img', 'aria-label': 'Recorded camera position' });
  const positionWrapper = document.createElement('div');
  positionWrapper.append(positionDot);
  const positionMarker = new maplibre.Marker({ element: positionWrapper, anchor: 'center' }).setLngLat([0, 0]);

  let popup: Maplibre.Popup | undefined;
  let popupFor: string | null = null;
  const closePopup = () => {
    const open = popup;
    popup = undefined; popupFor = null;
    open?.remove();
  };
  const showPopup = (item: Located | undefined) => {
    if (item?.id === popupFor) return;
    closePopup();
    if (!item) return;
    const details = element('div', 'map-location-details');
    const place = document.createElement('strong');
    place.textContent = item.place;
    const date = document.createElement('time');
    date.dateTime = item.date;
    date.textContent = tripDate(item.date);
    details.append(place, date);
    const opened = new maplibre.Popup({ closeOnClick: false, focusAfterOpen: false, maxWidth: '280px', offset: 14 })
      .setLngLat(lngLat(item.gps)).setDOMContent(details).addTo(map);
    opened.on('close', () => { if (popup === opened) { popup = undefined; popupFor = null; emit({ _tag: 'ClosedPopup' }); } });
    popup = opened; popupFor = item.id;
  };

  const activeTrack = () => {
    const item = media.find(candidate => candidate.id === args.video);
    return item?.kind === 'video' ? item.media.track ?? [] : [];
  };

  const reveal = (item: TripMapItem) => {
    if (!item.gps || activeTrack().length) return;
    const gps = lngLat(item.gps);
    const point = map.project(gps);
    const crowded = located.filter(other => other.id !== item.id &&
      maplibre.LngLat.convert(gps).distanceTo(maplibre.LngLat.convert(lngLat(other.gps))) < 12000);
    if (crowded.length && map.getZoom() < 9.5) {
      const bounds = new maplibre.LngLatBounds(gps, gps);
      for (const other of crowded) bounds.extend(lngLat(other.gps));
      map.fitBounds(bounds, { ...cameraTransition, maxZoom: 9.5, absolutePadding: true, padding: { top: 140, bottom: 180, left: 50, right: 50 } });
    } else if (point.x < 30 || point.x > container.clientWidth - 30 || point.y < 130 || point.y > container.clientHeight - 160) {
      map.panTo(gps, cameraTransition);
    }
  };

  const fit = (animate: boolean) => {
    if (!located.length && !wholeWorld) return;
    const motion = animate ? cameraTransition : { duration: 0 };
    if (wholeWorld) {
      map.fitBounds(overview.bounds, { absolutePadding: true, padding: clearOfOverlays(), ...motion });
      return;
    }
    if (located.length === 1) {
      map.fitBounds(overview.bounds, { absolutePadding: true, padding: region.id === 'world' ? clearOfOverlays() : 36, ...motion });
      return;
    }
    const bounds = new maplibre.LngLatBounds();
    for (const item of located) bounds.extend(lngLat(item.gps));
    const narrow = container.clientWidth < 600;
    map.fitBounds(bounds, {
      absolutePadding: true, maxZoom: 12, ...motion,
      padding: region.id === 'world'
        ? { ...clearOfOverlays(), left: narrow ? 44 : 120, right: narrow ? 44 : 120 }
        : { top: 150, bottom: narrow ? 220 : 180, left: narrow ? 44 : 120, right: narrow ? 44 : 120 },
    });
  };

  /** The square world stage is short: keep its pins clear of the caption above and the photo strip below. */
  const clearOfOverlays = (): Maplibre.PaddingOptions => {
    const bounds = container.getBoundingClientRect();
    const caption = stage?.querySelector('.map-caption')?.getBoundingClientRect();
    const strip = stage?.querySelector('.map-media-strip')?.getBoundingClientRect();
    return {
      top: caption ? Math.max(36, caption.bottom - bounds.top + 16) : 36,
      bottom: strip && strip.height > 0 ? Math.max(36, bounds.bottom - strip.top + 16) : 36,
      left: 36, right: 36,
    };
  };

  const fitPlayback = () => {
    const track = activeTrack();
    if (!track.length) return;
    const longitudes = track.map(sample => sample[1]), latitudes = track.map(sample => sample[2]);
    const narrow = container.clientWidth < 600, bounds = container.getBoundingClientRect();
    const panel = stage?.querySelector('.video-viewer')?.getBoundingClientRect();
    const caption = stage?.querySelector('.map-caption')?.getBoundingClientRect();
    map.fitBounds([[Math.min(...longitudes), Math.min(...latitudes)], [Math.max(...longitudes), Math.max(...latitudes)]], {
      absolutePadding: true, maxZoom: 17, duration: 0,
      padding: {
        top: caption ? caption.bottom - bounds.top + 24 : 140,
        bottom: narrow ? panel ? bounds.bottom - panel.top + 28 : 390 : 75,
        left: narrow ? 45 : panel ? panel.right - bounds.left + 40 : 430, right: 45,
      },
    });
  };

  const drawRoute = () => {
    const track = activeTrack();
    const segments: Array<Array<[number, number]>> = [[]];
    track.forEach((sample, index) => {
      const previous = track[index - 1];
      if (previous && sample[0] - previous[0] > 5) segments.push([]);
      segments.at(-1)?.push([sample[1], sample[2]]);
    });
    const data: Feature<MultiLineString> = {
      type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: segments.filter(segment => segment.length > 1) },
    };
    const source = map.getSource<Maplibre.GeoJSONSource>('recorded-video-route');
    if (!track.length) {
      if (map.getLayer('recorded-video-route-line')) map.removeLayer('recorded-video-route-line');
      if (source) map.removeSource('recorded-video-route');
    } else if (source) {
      source.setData(data);
    } else {
      map.addSource('recorded-video-route', { type: 'geojson', data });
      map.addLayer({ id: 'recorded-video-route-line', type: 'line', source: 'recorded-video-route', paint: { 'line-color': '#175e9b', 'line-width': 3, 'line-opacity': .75 } });
    }
  };

  const drawPosition = () => {
    const position = videoPosition(activeTrack(), args.playbackTime);
    if (!position) { positionMarker.remove(); return; }
    positionDot.dataset['longitude'] = String(position[0]);
    positionDot.dataset['latitude'] = String(position[1]);
    positionDot.dataset['playbackTime'] = String(args.playbackTime);
    positionMarker.setLngLat(lngLat(position)).addTo(map);
  };

  const showSelection = () => {
    for (const [id, pin] of pins) pin.setAttribute('aria-pressed', String(id === args.selected));
    showPopup(region.id !== 'taiwan' && !args.modal ? located.find(item => item.id === args.selected) : undefined);
  };

  const update = (next: Args) => {
    const previous = args;
    args = next;
    if (!loaded) return;
    if (next.viewing && !previous.viewing) map.stop();
    showSelection();
    if (next.video !== previous.video) {
      const track = activeTrack();
      if (track.length) {
        previousView ??= { center: map.getCenter().toArray(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch(), padding: map.getPadding() };
        fitPlayback();
      } else if (next.video === null && previousView) {
        map.jumpTo(previousView);
        previousView = null;
      }
      drawRoute();
      recordCamera();
    }
    if (next.selected !== previous.selected && next.selected !== null) {
      const item = media.find(candidate => candidate.id === next.selected);
      if (item) reveal(item);
    }
    if (next.fitRequests !== previous.fitRequests) fit(true);
    drawPosition();
  };

  map.on('load', () => {
    map.getCanvas().addEventListener('webglcontextlost', () => emit({ _tag: 'Failed' }), { once: true });
    map.resize(); fit(false); loaded = true;
    showSelection(); drawRoute(); drawPosition(); recordCamera();
    emit({ _tag: 'Ready' });
  });
  map.on('error', event => { console.warn('Local map unavailable:', event.error.message); emit({ _tag: 'Failed' }); });
  map.on('resize', () => {
    if (activeTrack().length) fitPlayback();
    else if (wholeWorld && !args.viewing) fit(false);
    recordCamera();
  });
  for (const name of ['movestart', 'moveend', 'idle'] as const) map.on(name, recordCamera);

  return { update, remove: () => { closePopup(); map.remove(); } };
}

/** Hands the map container to MapLibre once the self-hosted regional archive has loaded. */
export const AttachMap = Mount.makeStream(
  'AttachMap',
  { args: MapArgs },
  (container: HTMLElement, args, changes) => Stream.callback<MapEvent>(queue => Effect.gen(function* () {
    const emit = (event: MapEvent) => { Queue.offerUnsafe(queue, event); };
    const trip = args.trip;
    const region = getMapRegion(trip.id, args.region);
    const lib = yield* Effect.tryPromise(async () => {
      const loaded = await import('./maplibre.ts');
      await loaded.loadArchive(region);
      return loaded;
    }).pipe(Effect.option);
    if (lib._tag === 'None') return emit({ _tag: 'Failed' });
    // MapLibre throws when WebGL is unavailable; the poster and dated links remain.
    const created = yield* Effect.acquireRelease(
      Effect.try(() => createTripMap(lib.value, container, trip, region, args, emit)).pipe(Effect.option),
      map => Effect.sync(() => { if (map._tag === 'Some') map.value.remove(); }),
    );
    if (created._tag === 'None') return emit({ _tag: 'Failed' });
    const map = created.value;
    yield* Stream.runForEach(changes, next => Effect.sync(() => map.update(next))).pipe(Effect.forkScoped);
  })),
);
