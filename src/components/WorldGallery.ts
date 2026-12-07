import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Button } from 'effect/ui/kit';
import { galleryCountries, galleryTrip } from '../../lib/gallery.ts';
import { Trip } from '../../lib/trips.ts';
import { TripMap } from './trip-map/TripMap.ts';

const Country = Schema.Literals(['all', ...galleryCountries.map(country => country.id)]);

const WorldGalleryMessage = UiSchema.TaggedEnum({
  PressedCountry: { country: Country },
});

const WorldGalleryDef = Html.component({
  name: 'WorldGallery',
  props: Schema.Struct({ trips: Schema.Array(Trip) }),
  model: Schema.Struct({ country: Country }),
  message: WorldGalleryMessage,
});

const filters = [{ id: 'all', name: 'All' }, ...galleryCountries] as const;

/**
 * Every approved trip on one world map. Country buttons swap the collection; the keyed map remounts,
 * which closes any open viewer and stops playback. Trip pages stay one native disclosure away.
 */
export const WorldGallery = WorldGalleryDef.make({
  init: () => ({ country: 'all' }),
  update: {
    PressedCountry: ($, { country }) => $.evolve({ country }),
  },
  view: WorldGalleryDef.view((h, model) => {
    const trip = galleryTrip(h.props.trips, model.country);
    return h.section.class('world-gallery').attr('aria-label', 'World gallery').children(
      h.fieldset.class('gallery-countries').children(
        h.legend('Country'),
        filters.map(filter => Button(h, { onPress: WorldGalleryMessage.PressedCountry({ country: filter.id }) })
          .key(filter.id)
          .attrs({ 'data-slot': 'button', 'aria-pressed': model.country === filter.id ? 'true' : 'false' })
          .children(filter.name)),
      ),
      trip && TripMap(h, { key: trip.id, props: { trip, linked: false, region: 'world', showMonth: false } }),
      h.details.class('gallery-trips').children(
        h.summary('Individual trips'),
        h.nav.attr('aria-label', 'Individual trips').children(h.props.trips.map(item =>
          h.a.key(item.id).class('trip-cover').attr('href', `/gallery/${item.id}`).children(item.title))),
      ),
    );
  }),
});
