import { Play } from 'lucide';
import { Schema } from 'effect';
import { Mount, UiSchema, type Component } from 'effect/ui';
import { Html, HtmlCommand } from 'effect/ui/html';
import { Button } from 'effect/ui/kit';
import { getMapRegion, MapRegionId } from '../../../lib/map-regions.ts';
import { mediaDescription, mediaHref, Trip, tripDate, tripMedia, videoPosition, type TripMapItem } from '../../../lib/trips.ts';
import { Icon } from '../Icon.ts';
import { AttachMap, type MapEvent } from './AttachMap.ts';
import { FollowPlayback, FollowStrip, ObserveVisibility, type Playback } from './mounts.ts';

const Card = Html.ref('MediaCard', 'button');
const CloseViewer = Html.ref('CloseViewer', 'button');
const CloseVideo = Html.ref('CloseVideo', 'button');

const TripMapModel = Schema.Struct({
  /** Near the viewport: the map starts loading. */
  visible: Schema.Boolean,
  renderer: Schema.Literals(['loading', 'maplibre', 'fallback']),
  /** The selected pin or card. */
  selected: Schema.NullOr(Schema.String),
  /** The open photo or video, by its place in date order. */
  index: Schema.NullOr(Schema.Number),
  /** Photos open in the native modal dialog; a video opened from the map plays in the small in-map player. */
  modal: Schema.Boolean,
  /** The card that opened the in-map player, which takes focus back when it closes. */
  opener: Schema.NullOr(Schema.String),
  playbackTime: Schema.Number,
  playbackError: Schema.Boolean,
  fitRequests: Schema.Number,
  reveal: Schema.NullOr(Schema.String),
  reveals: Schema.Number,
});
type TripMapModel = typeof TripMapModel.Type;

const Direction = Schema.Literals([-1, 1]);
type Direction = typeof Direction.Type;

export const TripMapMessage = UiSchema.TaggedEnum({
  SawMap: {},
  LoadedMap: {},
  FailedMap: {},
  PressedPin: { id: Schema.String },
  ClosedPopup: {},
  HoveredCard: { id: Schema.String },
  SwipedToCard: { id: Schema.String },
  PressedCard: { id: Schema.String },
  SteppedFromCard: { id: Schema.String, direction: Direction },
  PressedPrevious: {},
  PressedNext: {},
  PressedArrow: { direction: Direction },
  PressedFit: {},
  CancelledViewer: {},
  ClosedViewer: {},
  PressedCloseViewer: {},
  PressedCloseVideo: {},
  PressedEscapeInVideo: {},
  ProgressedPlayback: { time: Schema.Number },
  FailedPlayback: {},
  CompletedFocus: {},
});
type TripMapMessage = typeof TripMapMessage.Type;

const Props = Schema.Struct({
  trip: Trip,
  /** The title links to the trip's own page. */
  linked: Schema.Boolean,
  /** The archive to draw on; null picks the trip's own region. */
  region: Schema.NullOr(MapRegionId),
  /** Collections such as the world gallery have no single month to show. */
  showMonth: Schema.Boolean,
});
type Props = typeof Props.Type;
type $ = Component.Update<TripMapModel, TripMapMessage, never, Props>;

const mediaOf = ($: { readonly props: Props }) => tripMedia($.props.trip);
const focused = () => TripMapMessage.CompletedFocus();

const mapMessage = (event: MapEvent): TripMapMessage => {
  switch (event._tag) {
    case 'Ready': return TripMapMessage.LoadedMap();
    case 'Failed': return TripMapMessage.FailedMap();
    case 'PressedPin': return TripMapMessage.PressedPin({ id: event.id });
    case 'ClosedPopup': return TripMapMessage.ClosedPopup();
  }
};
const playbackMessage = (playback: Playback): TripMapMessage => {
  switch (playback._tag) {
    case 'Progressed': return TripMapMessage.ProgressedPlayback({ time: playback.time });
    case 'Failed': return TripMapMessage.FailedPlayback();
  }
};

/** Selects a card or pin; the map reveals it, and `reveal` centres its card in the strip. */
const select = ($: $, id: string, reveal: boolean) =>
  $.evolve({ selected: id, ...(reveal ? { reveal: id, reveals: (n: number) => n + 1 } : {}) });

/** Opens the photo or video at `next`; photos open the modal dialog, videos from the map play beside it. */
const activate = ($: $, next: number, opener: string | null) => {
  const media = mediaOf($), item = media[next], model = $.model;
  if (!item || next === model.index) return $.evolve({});
  const modal = model.modal || item.kind === 'photo';
  const step = $.evolve({
    index: next, modal, playbackTime: 0, playbackError: false,
    opener: model.index === null ? opener : model.opener,
    ...(modal ? {} : { selected: item.id, reveal: item.id, reveals: (n: number) => n + 1 }),
  });
  const edge = next === 0 || next === media.length - 1;
  if (modal) return model.modal && edge ? step.run(HtmlCommand.focus(CloseViewer, focused)) : step;
  return model.index === null || edge ? step.run(HtmlCommand.focus(CloseVideo, focused)) : step;
};

const step = ($: $, direction: Direction) => $.model.index === null ? $.evolve({}) : activate($, $.model.index + direction, null);

const closeViewer = ($: $) => $.evolve({ modal: false, index: null, playbackTime: 0, playbackError: false });

const closeVideo = ($: $) => {
  const opener = $.model.opener;
  const closed = $.evolve({ index: null, opener: null, playbackTime: 0, playbackError: false });
  return opener === null ? closed : closed.run(HtmlCommand.focus(Card.at(opener), focused));
};

const TripMapDef = Html.component({ name: 'TripMap', props: Props, model: TripMapModel, message: TripMapMessage });

const arrow = (key: string): Direction | undefined => key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : undefined;

const tripMapView = TripMapDef.view((h, model) => {
  const trip = h.props.trip;
  const region = getMapRegion(trip.id, h.props.region ?? undefined);
  const media = tripMedia(trip);
  const active = model.index === null ? undefined : media[model.index];
  const clip = active?.kind === 'video' ? active : undefined;
  const photo = active?.kind === 'photo' ? active : undefined;
  const inMapVideo = model.modal ? undefined : clip;
  const failed = model.renderer === 'fallback', ready = model.renderer === 'maplibre';

  const navigation = h.nav.attr('aria-label', 'Media navigation').children(
    Button(h, { props: { disabled: model.index === null || model.index === 0 }, onPress: TripMapMessage.PressedPrevious() }).attr('data-slot', 'button').children('previous'),
    h.span.attr('aria-live', 'polite').children(model.index === null ? '' : `${model.index + 1} / ${media.length}`),
    Button(h, { props: { disabled: model.index === null || model.index === media.length - 1 }, onPress: TripMapMessage.PressedNext() }).attr('data-slot', 'button').children('next'),
  );

  const videoContent = (item: TripMapItem & { readonly kind: 'video' }) => {
    const video = item.media;
    const status = failed ? 'Map unavailable' : video.track ? videoPosition(video.track, model.playbackTime) ? 'GPS' : 'GPS gap' : 'No GPS';
    return h.section.class(model.modal ? 'video-viewer modal-video' : 'video-viewer').attr('aria-label', video.title)
      .on('keydown', ({ key }) => {
        if (model.modal) return undefined;
        if (key === 'Escape') return TripMapMessage.PressedEscapeInVideo();
        const direction = arrow(key);
        return direction === undefined ? undefined : TripMapMessage.PressedArrow({ direction });
      }, { preventDefault: true })
      .children(
        !model.modal && h.header(
          h.div(h.h2.id(`video-viewer-${trip.id}`).children(item.place), h.time.attr('datetime', item.date).children(tripDate(item.date))),
          Button(h, { onPress: TripMapMessage.PressedCloseVideo() }).ref(CloseVideo).attr('data-slot', 'button').children('close'),
        ),
        h.div.class('video-frame').children(
          h.video.key(video.id)
            .attrs({ src: video.src, poster: video.poster, controls: '', playsinline: '', preload: 'none', 'aria-label': video.title, 'data-player': 'native' })
            .style({ width: '100%', height: '100%' })
            // The browser's own controls keep their arrow keys.
            .on('keydown', () => undefined)
            .onMount(FollowPlayback().pipe(Mount.map(playbackMessage)))
            .children(
              video.captions !== undefined && h.track.attrs({ kind: 'captions', src: video.captions, srclang: 'en', label: 'English', default: '' }),
              h.a.attr('href', video.src).children('Open video'),
            ),
        ),
        video.caption !== null && h.p.class('media-description').children(video.caption ?? video.title),
        !model.modal && navigation,
        model.playbackError && h.p.class('video-review-note').attr('aria-live', 'polite')
          .children('This browser could not play this video. Download the original file to view it in a compatible player.'),
        h.a.class('video-original').attrs({ href: video.original?.src ?? video.src, download: '' }).children('original'),
        !model.modal && h.p.class('video-position-status').attr('aria-live', 'off').children(status),
        trip.draft === true && video.captions === undefined && h.p.class('video-review-note').children('Unreviewed audio/captions'),
      );
  };

  const strip = h.div.class('map-media-strip')
    .attrs({ role: 'group', 'aria-label': 'Photos and videos, chronological order', hidden: inMapVideo ? '' : undefined })
    .onMount(FollowStrip({ reveal: model.reveal, reveals: model.reveals }).pipe(Mount.map(id => TripMapMessage.SwipedToCard({ id }))))
    .children(media.map((item, index) => {
      const preview = item.kind === 'photo' ? item.media.src.replace('-1800.webp', '-640.webp') : item.media.poster;
      const pressed = model.selected === item.id;
      return Button(h, { onPress: TripMapMessage.PressedCard({ id: item.id }) })
        .key(item.id).ref(Card.at(item.id))
        .class('map-photo-marker map-strip-card')
        .attrs({
          'data-slot': 'button', 'data-media-id': item.id, 'data-stop-id': item.stopId, 'data-kind': item.kind,
          'aria-label': `${mediaDescription(item)}, ${tripDate(item.date)}. ${pressed ? 'Open' : item.gps ? 'Show on map' : 'Select (no recorded GPS)'}`,
          'aria-keyshortcuts': 'ArrowLeft ArrowRight', 'aria-pressed': pressed ? 'true' : 'false', title: item.place,
        })
        .on('pointerenter', ({ pointerType }) => pointerType === 'mouse' ? TripMapMessage.HoveredCard({ id: item.id }) : undefined)
        .on('keydown', ({ key }) => {
          const direction = arrow(key);
          return direction === undefined ? undefined : TripMapMessage.SteppedFromCard({ id: item.id, direction });
        }, { preventDefault: true })
        .children(h.span.class('map-polaroid').style({ transform: `rotate(${[-3, 2, -1][index % 3] ?? 0}deg)` }).children(
          h.img.attrs({ src: preview, alt: '', width: '86', height: '70' }),
          item.kind === 'video' && Icon(h, 'play', Play, { size: 12, className: 'map-polaroid-play' }),
          h.time.attr('datetime', item.date).children(tripDate(item.date)),
        ));
    }));

  const title = h.props.linked ? h.a.class('trip-cover').attr('href', `/gallery/${trip.id}`).children(trip.title) : trip.title;
  return h.section.class('trip-map')
    .attrs({ 'aria-label': `${trip.title} travel map`, 'data-renderer': model.renderer })
    .onMount(ObserveVisibility().pipe(Mount.map(() => TripMapMessage.SawMap())))
    .children(
      h.div.class('trip-map-stage').children(
        h.div.class('map-static').attr('hidden', ready && !failed ? '' : undefined).children(
          h.img.class('map-poster').attrs({ src: region.poster, alt: region.posterAlt, width: '1200', height: '800' }),
          h.details.class('map-static-photos').children(
            h.summary('Media and dates'),
            media.map(item => h.a.key(item.id).attr('href', mediaHref(item)).children(
              `${item.place} · `, h.time.attr('datetime', item.date).children(tripDate(item.date)), item.kind === 'video' && ' · video',
            )),
          ),
          h.small.class('map-static-credit').children(
            h.a.attr('href', 'https://protomaps.com').children('Protomaps'), ' · © ',
            h.a.attr('href', 'https://www.openstreetmap.org/copyright').children('OpenStreetMap'), ' · ',
            h.a.attr('href', 'https://esa-worldcover.org/en/data-access').children('ESA WorldCover'), ' (',
            h.a.attr('href', 'https://creativecommons.org/licenses/by/4.0/').children('CC BY 4.0'), ')',
          ),
        ),
        model.visible && !failed && h.div.key(`map-${region.id}-${trip.id}`).class('trip-map-canvas').style({ position: 'relative', width: '100%', height: '100%' })
          .onMount(AttachMap({
            trip, region: region.id, selected: model.selected, viewing: active !== undefined, modal: model.modal,
            video: inMapVideo?.id ?? null, playbackTime: model.playbackTime, fitRequests: model.fitRequests,
          }).pipe(Mount.map(mapMessage))),
        model.visible && !failed && Button(h, { onPress: TripMapMessage.PressedFit() }).class('map-fit').attr('data-slot', 'button').children(`Fit ${region.label}`),
        model.visible && !failed && strip,
        inMapVideo && videoContent(inMapVideo),
        h.header.class('map-caption').children(
          h.props.linked || !h.props.showMonth ? h.h2(title) : h.h1(title),
          h.props.showMonth && h.time.attr('datetime', trip.month).children(tripDate(trip.month)),
          trip.draft === true && h.small('draft'),
        ),
      ),
      h.dialog.class('photo-viewer').attrs({ 'aria-labelledby': `viewer-${trip.id}`, closedby: 'any' })
        .modal(model.modal)
        .on('cancel', TripMapMessage.CancelledViewer())
        .on('close', TripMapMessage.ClosedViewer())
        .on('keydown', ({ key }) => {
          const direction = arrow(key);
          return direction === undefined ? undefined : TripMapMessage.PressedArrow({ direction });
        }, { preventDefault: true })
        .children(
          h.header(
            h.div(h.h2.id(`viewer-${trip.id}`).children(active?.place ?? trip.title), active && h.time.attr('datetime', active.date).children(tripDate(active.date))),
            Button(h, { onPress: TripMapMessage.PressedCloseViewer() }).ref(CloseViewer).attr('data-slot', 'button').children('close'),
          ),
          model.modal && clip && videoContent(clip),
          photo && h.figure(
            h.img.attrs({
              src: photo.media.original?.src ?? photo.media.src, alt: photo.media.alt,
              width: String(photo.media.original?.width ?? photo.media.width), height: String(photo.media.original?.height ?? photo.media.height),
            }),
            photo.media.caption !== null && h.figcaption.class('media-description').children(photo.media.caption ?? photo.media.alt),
          ),
          navigation,
        ),
    );
});

export const TripMap = TripMapDef.make({
  init: () => ({
    visible: false, renderer: 'loading', selected: null, index: null, modal: false, opener: null,
    playbackTime: 0, playbackError: false, fitRequests: 0, reveal: null, reveals: 0,
  }),
  update: {
    SawMap: $ => $.evolve({ visible: true }),
    LoadedMap: $ => $.evolve({ renderer: 'maplibre' }),
    FailedMap: $ => $.evolve({ renderer: 'fallback' }),
    PressedPin: ($, { id }) => select($, id, true),
    ClosedPopup: $ => $.evolve({ selected: null }),
    HoveredCard: ($, { id }) => select($, id, false),
    SwipedToCard: ($, { id }) => select($, id, false),
    PressedCard: ($, { id }) => $.model.selected === id
      ? activate($, mediaOf($).findIndex(item => item.id === id), id)
      : select($, id, false),
    SteppedFromCard: ($, { id, direction }) => {
      const media = mediaOf($);
      const next = media[Math.max(0, Math.min(media.length - 1, media.findIndex(item => item.id === id) + direction))];
      return next ? select($, next.id, true).run(HtmlCommand.focus(Card.at(next.id), focused, { preventScroll: true })) : $.evolve({});
    },
    PressedPrevious: $ => step($, -1),
    PressedNext: $ => step($, 1),
    PressedArrow: ($, { direction }) => step($, direction),
    PressedFit: $ => $.evolve({ fitRequests: n => n + 1 }),
    // Escape, or a click on the backdrop outside the dialog's box, asks to close it.
    CancelledViewer: $ => closeViewer($),
    // The browser can force a modal closed; the Model follows.
    ClosedViewer: $ => $.model.modal ? closeViewer($) : $.evolve({}),
    PressedCloseViewer: $ => closeViewer($),
    PressedCloseVideo: $ => closeVideo($),
    PressedEscapeInVideo: $ => closeVideo($),
    ProgressedPlayback: ($, { time }) => $.evolve({ playbackTime: time }),
    FailedPlayback: $ => $.evolve({ playbackError: true }),
    CompletedFocus: $ => $.evolve({}),
  },
  view: tripMapView,
});
