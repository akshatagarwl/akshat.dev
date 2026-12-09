import { Schema } from 'effect';
import { Head, UiSchema } from 'effect/ui';
import { Html, HtmlHead } from 'effect/ui/html';
import { findNote, findTrip, site, trips, type Note as NoteRecord } from './data.ts';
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
type Crumb = { readonly name: string; readonly path: string };

const absolute = (path: string) => `${ORIGIN}${path === '/' ? '' : path}`;

/** Where a route sits under home, for BreadcrumbList structured data. Home and missing pages have none. */
const trail = (route: AppRoute): ReadonlyArray<Crumb> => {
  const home = { name: 'Home', path: '/' };
  const gallery = { name: 'Gallery', path: AppRoute.Gallery.href() };
  switch (route._tag) {
    case 'Gallery': return trips.length ? [home, gallery] : [];
    case 'Trip': {
      const trip = findTrip(route.params.trip);
      return trip ? [home, gallery, { name: trip.title, path: AppRoute.Trip.href({ params: { trip: trip.id } }) }] : [];
    }
    case 'Note': {
      const note = findNote(route.params.slug);
      return note ? [home, { name: note.title, path: `/${note.slug}` }] : [];
    }
    case 'Home': case 'NotFound': return [];
  }
};

const breadcrumbs = (crumbs: ReadonlyArray<Crumb>) => HtmlHead.jsonLd({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.name, item: absolute(crumb.path) })),
}, { key: 'breadcrumbs' });

/** Notes are articles; their dates come from the git history of content/<slug>.md, and are omitted without it. */
const article = (note: NoteRecord, description: string) => {
  const dates = site.dates[`/${note.slug}`];
  return HtmlHead.jsonLd({
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: note.title,
    description,
    about: note.topic,
    url: absolute(`/${note.slug}`),
    mainEntityOfPage: absolute(`/${note.slug}`),
    image: `${ORIGIN}/og.png`,
    inLanguage: 'en',
    author: { '@type': 'Person', '@id': `${ORIGIN}/#person`, name: NAME, url: ORIGIN },
    isPartOf: { '@type': 'WebSite', '@id': `${ORIGIN}/#website`, name: 'akshat.dev', url: ORIGIN },
    ...(dates ? { datePublished: dates.published, dateModified: dates.modified } : {}),
  }, { key: 'article' });
};

/** Search engines cut descriptions near 160 characters, so long place lists end with a count instead. */
const DESCRIPTION_LIMIT = 160;
const tripDescription = (trip: Trip) => {
  const places = [...new Set(trip.stops.map(stop => stop.place))];
  const lead = `Photos and videos from ${trip.title}, ${tripDate(trip.month)}, by ${NAME}, pinned on a map: `;
  const lists = places.map((_, i) => {
    const shown = places.length - i;
    return i === 0 ? places.join(', ') : `${places.slice(0, shown).join(', ')} and ${i} more places`;
  });
  return `${lead}${lists.find(list => lead.length + list.length + 1 <= DESCRIPTION_LIMIT) ?? `${places.length} places`}.`;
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
        ? { title: `${note.title} — ${NAME}`, description: `${note.description} Working context for coding agents, not for human eyes.`, canonical: `/${note.slug}`, index: true }
        : NOT_FOUND;
    }
    case 'NotFound': return NOT_FOUND;
  }
};

/** Profiles that are also Akshat: schema.org sameAs, and rel="me" links that GitHub, Mastodon and Gravatar use to verify the site. */
const PROFILES = ['https://github.com/akshatagarwl', 'https://x.com/akshatagarwl', 'https://www.linkedin.com/in/akshatagarwl/', 'https://gravatar.com/akshataga'];

/** schema.org identity for search engines: who runs the site and where else they publish. */
const identity = HtmlHead.jsonLd({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${ORIGIN}/#website`, url: ORIGIN, name: 'akshat.dev', inLanguage: 'en', publisher: { '@id': `${ORIGIN}/#person` } },
    {
      '@type': 'Person', '@id': `${ORIGIN}/#person`, name: NAME, url: ORIGIN, email: 'mailto:hey@akshat.dev',
      // The Gravatar photo, linked so it follows Gravatar; only crawlers read JSON-LD, so browsers never fetch it.
      image: { '@type': 'ImageObject', url: 'https://gravatar.com/avatar/90583aaf38527a073490efff1a0d2f44731ae196bbf2e580401aa594595abec0?s=512', width: 512, height: 512 },
      knowsAbout: ['OpenTelemetry', 'Observability', 'Profiling', 'Go', 'Rust'],
      sameAs: PROFILES,
    },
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
    const crumbs = trail(route);
    const note = route._tag === 'Note' ? findNote(route.params.slug) : undefined;
    return [
      HtmlHead.lang('en'),
      HtmlHead.htmlData('data-appearance', 'light'),
      Head.title(title),
      HtmlHead.meta({ name: 'description', content: description }),
      ...(canonical === undefined ? [] : [
        HtmlHead.link({ rel: 'canonical', href: absolute(canonical) }),
        HtmlHead.meta({ property: 'og:url', content: absolute(canonical) }),
      ]),
      HtmlHead.meta({ property: 'og:title', content: title }),
      HtmlHead.meta({ property: 'og:description', content: description }),
      HtmlHead.meta({ name: 'twitter:title', content: title }),
      HtmlHead.meta({ name: 'twitter:description', content: description }),
      HtmlHead.meta({ property: 'og:locale', content: 'en_US' }),
      HtmlHead.meta({ property: 'og:type', content: note ? 'article' : 'website' }),
      ...(note ? [article(note, description)] : []),
      ...(route._tag === 'Home' ? [identity, ...PROFILES.map(href => HtmlHead.link({ rel: 'me', href }))] : []),
      ...(crumbs.length ? [breadcrumbs(crumbs)] : []),
      ...(site.preview || !index ? [HtmlHead.meta({ name: 'robots', content: 'noindex, nofollow' })] : []),
    ];
  },
  view: appView,
});
