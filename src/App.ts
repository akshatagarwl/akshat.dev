import { Schema } from 'effect';
import { Head, UiSchema } from 'effect/ui';
import { Html, HtmlHead } from 'effect/ui/html';
import { findNote, findTrip, site, trips } from './data.ts';
import { tripDate, type Trip } from '../lib/trips.ts';
import { FlowerGarden } from './components/FlowerGarden.ts';
import { Margins } from './components/Landscape.ts';
import { TripMap } from './components/trip-map/TripMap.ts';
import { Home } from './pages/Home.ts';
import { Note } from './pages/Note.ts';
import { WorldGallery } from './components/WorldGallery.ts';
import { NotFound } from './pages/NotFound.ts';
import { AppRoute } from './routes.ts';

const ORIGIN = 'https://akshat.dev';
const NAME = 'Akshat Agarwal';
const SITE_DESCRIPTION = 'Side projects by Akshat Agarwal: sigiro, OpenTelemetry profilers for Go and Rust, linguabench, anemoia, openelections.in and transfers.fyi.';
const NOT_FOUND: Page = { title: `Page not found — ${NAME}`, description: SITE_DESCRIPTION, canonical: undefined, index: false };

type Page = { readonly title: string; readonly description: string; readonly canonical: string | undefined; readonly index: boolean };

const tripDescription = (trip: Trip) => {
  const places = [...new Set(trip.stops.map(stop => stop.place))];
  return `Photos and videos from ${trip.title}, ${tripDate(trip.month)}, pinned on a map: ${places.join(', ')}.`;
};

/** Title, description, canonical path and indexing for each route. Missing pages are never indexed. */
const page = (route: AppRoute): Page => {
  switch (route._tag) {
    case 'Home': return { title: `${NAME} — side projects, notes and travel maps`, description: SITE_DESCRIPTION, canonical: '/', index: true };
    case 'Gallery': return trips.length
      ? { title: `Gallery — ${NAME}`, description: `Travel photos and videos on maps by ${NAME}: ${trips.map(trip => trip.title).join(', ')}.`, canonical: '/gallery', index: true }
      : NOT_FOUND;
    case 'Trip': {
      const trip = findTrip(route.params.trip);
      return trip
        ? { title: `${trip.title} — gallery — ${NAME}`, description: tripDescription(trip), canonical: AppRoute.Trip.href({ params: { trip: trip.id } }), index: trip.draft !== true }
        : NOT_FOUND;
    }
    case 'Note': {
      const note = findNote(route.params.slug);
      return note
        ? { title: `${note.title} — agent notes — ${NAME}`, description: `${note.description} Working context for coding agents, not for human eyes.`, canonical: `/${note.slug}`, index: true }
        : NOT_FOUND;
    }
    case 'NotFound': return NOT_FOUND;
  }
};

/** schema.org identity for search engines: who runs the site and where else they publish. */
const identity = HtmlHead.jsonLd({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${ORIGIN}/#website`, url: ORIGIN, name: 'akshat.dev', inLanguage: 'en', publisher: { '@id': `${ORIGIN}/#person` } },
    { '@type': 'Person', '@id': `${ORIGIN}/#person`, name: NAME, url: ORIGIN, email: 'mailto:hey@akshat.dev', sameAs: ['https://github.com/akshatagarwl', 'https://x.com/akshatagarwl', 'https://www.linkedin.com/in/akshatagarwl/'] },
  ],
}, { key: 'identity' });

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
        WorldGallery(h, { key: 'world', props: { trips } }),
      );
      case 'Trip': {
        const trip = findTrip(route.params.trip);
        return trip ? h.div.class('trip-page').children(TripMap(h, { key: trip.id, props: { trip, linked: false, region: null, showMonth: true } })) : NotFound(h);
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
    const route = $.props.route;
    const { title, description, canonical, index } = page(route);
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
      HtmlHead.meta({ property: 'og:locale', content: 'en_US' }),
      ...(route._tag === 'Home' ? [identity] : []),
      ...(site.preview || !index ? [HtmlHead.meta({ name: 'robots', content: 'noindex, nofollow' })] : []),
    ];
  },
  view: appView,
});
