import { document } from 'virtual:effect/ui/document';
import { layerHttp } from 'effect/ui/html/HtmlServerHttp';
import { App } from './App.ts';
import { notes, trips } from './data.ts';
import { AppRoute } from './routes.ts';

// Every page is rendered per request in `vite dev` and prerendered to out/ in `vite build`.
export default layerHttp(App, {
  routes: AppRoute,
  document,
  status: route => route._tag === 'NotFound' || (route._tag === 'Travels' && trips.length === 0) ? 404 : 200,
});

export const prerender = [
  AppRoute.Home.href(),
  ...notes.map(note => AppRoute.Note.href({ params: { slug: note.slug } })),
  ...(trips.length ? [AppRoute.Travels.href(), ...trips.map(trip => AppRoute.Trip.href({ params: { trip: trip.id } }))] : []),
  '/404',
];
