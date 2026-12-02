import { Schema } from 'effect';
import { Head, UiSchema } from 'effect/ui';
import { Html, HtmlHead } from 'effect/ui/html';
import { findNote, findTrip, site, trips } from './data.ts';
import { FlowerGarden } from './components/FlowerGarden.ts';
import { Margins } from './components/Landscape.ts';
import { TripMap } from './components/trip-map/TripMap.ts';
import { Home } from './pages/Home.ts';
import { Note } from './pages/Note.ts';
import { TravelGallery } from './pages/Travels.ts';
import { NotFound } from './pages/NotFound.ts';
import { AppRoute } from './routes.ts';

const ORIGIN = 'https://akshat.dev';
const SITE_DESCRIPTION = 'I use this website as a dumping ground for some of my side projects.';

type Page = { readonly title: string; readonly description: string; readonly canonical: string | undefined; readonly index: boolean };

/** Page metadata, matching what the Next.js export wrote. */
const page = (route: AppRoute): Page => {
  switch (route._tag) {
    case 'Home': return { title: 'Akshat', description: SITE_DESCRIPTION, canonical: '/', index: true };
    case 'Gallery': return trips.length
      ? { title: 'Gallery — Akshat', description: SITE_DESCRIPTION, canonical: '/gallery', index: true }
      : { title: 'Akshat', description: SITE_DESCRIPTION, canonical: undefined, index: true };
    case 'Trip': {
      const trip = findTrip(route.params.trip);
      return { title: `${trip?.title ?? 'Gallery'} — gallery — Akshat`, description: SITE_DESCRIPTION, canonical: AppRoute.Trip.href({ params: { trip: route.params.trip } }), index: trip?.draft !== true };
    }
    case 'Note': {
      const note = findNote(route.params.slug);
      return note
        ? { title: `${note.title} — agent notes — Akshat`, description: `${note.description} Working context for coding agents, not for human eyes.`, canonical: `/${note.slug}`, index: true }
        : { title: 'Akshat', description: SITE_DESCRIPTION, canonical: undefined, index: true };
    }
    case 'NotFound': return { title: 'Akshat', description: SITE_DESCRIPTION, canonical: undefined, index: true };
  }
};

const AppDef = Html.component({
  name: 'App',
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
});

const appView = AppDef.view(h => {
  const route = h.props.route;
  const content = () => {
    switch (route._tag) {
      case 'Home': return Home(h, FlowerGarden(h, { key: 'main', props: { side: 'main' } }));
      case 'Gallery': return trips.length === 0 ? NotFound(h) : h.div.class('trip-index').children(
        h.a.class('back-link').attr('href', '/').children('back home'),
        h.h1('gallery'),
        TravelGallery(h, trips, false),
      );
      case 'Trip': {
        const trip = findTrip(route.params.trip);
        return trip ? h.div.class('trip-page').children(TripMap(h, { key: trip.id, props: { trip, linked: false } })) : NotFound(h);
      }
      case 'Note': {
        const note = findNote(route.params.slug);
        return note ? Note(h, note) : NotFound(h);
      }
      case 'NotFound': return NotFound(h);
    }
  };
  // One root element for hydration; `display: contents` keeps the layout exactly as the old body children.
  return h.div.class('page').children(
    h.a.class('skip-link').attr('href', '#main').children('Skip to content'),
    Margins(h),
    FlowerGarden(h, { key: 'left', props: { side: 'left' } }),
    FlowerGarden(h, { key: 'right', props: { side: 'right' } }),
    h.div.class('site-shell').children(
      h.header.class('site-header').children(
        h.a.class('site-brand').attrs({ href: '/', 'aria-label': 'Akshat home' }).children('akshat.dev'),
        trips.length > 0 && h.nav.attr('aria-label', 'Main').children(h.a.attr('href', AppRoute.Gallery.href()).children('gallery')),
      ),
      h.main.id('main').attr('data-content', '').children(content()),
      h.footer.class('site-footer').children(
        h.a.attrs({ href: 'https://github.com/akshatagarwl/akshat.dev', target: '_blank', rel: 'noopener noreferrer' }).children('source'),
        h.a.attrs({ href: 'https://github.com/VedSoni-dev/seedbed', target: '_blank', rel: 'noopener noreferrer' }).children('garden by seedbed'),
      ),
    ),
  );
});

export const App = AppDef.make({
  init: () => null,
  update: {},
  head: $ => {
    const { title, description, canonical, index } = page($.props.route);
    return [
      HtmlHead.lang('en'),
      HtmlHead.htmlData('data-appearance', 'light'),
      Head.title(title),
      HtmlHead.meta({ name: 'description', content: description }),
      ...(canonical === undefined ? [] : [
        HtmlHead.link({ rel: 'canonical', href: `${ORIGIN}${canonical === '/' ? '' : canonical}` }),
        HtmlHead.meta({ property: 'og:url', content: `${ORIGIN}${canonical === '/' ? '' : canonical}` }),
      ]),
      HtmlHead.meta({ property: 'og:title', content: title }),
      HtmlHead.meta({ property: 'og:description', content: description }),
      HtmlHead.meta({ name: 'twitter:title', content: title }),
      HtmlHead.meta({ name: 'twitter:description', content: description }),
      ...(site.preview || !index ? [HtmlHead.meta({ name: 'robots', content: 'noindex, nofollow' })] : []),
    ];
  },
  view: appView,
});
