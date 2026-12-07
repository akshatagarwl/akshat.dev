import type { Html } from 'effect/ui/html';
import type { Trip } from '../../lib/trips.ts';
import { TripMap } from '../components/trip-map/TripMap.ts';

/** Every approved trip as a map cover linking to its own page; nothing at all until a trip exists. */
export const TravelGallery = <M>(h: Html.H<M>, trips: ReadonlyArray<Trip>, heading = true) =>
  trips.length === 0 ? null : h.section.id('travels').class('content-section trip-gallery').attr('aria-label', 'Travel maps').children(
    heading && h.h2('travels'),
    h.div.class('trip-covers').children(trips.map(trip => TripMap(h, { key: trip.id, props: { trip, linked: true, region: null, showMonth: true } }))),
  );
