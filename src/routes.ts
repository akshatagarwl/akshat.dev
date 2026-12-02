import { Schema } from 'effect';
import { Route } from 'effect/ui';
import { noteSlugs, tripIds } from './data.ts';

const member = (values: ReadonlyArray<string>) => Schema.String.check(Schema.makeFilter((value: string) => values.includes(value)));

// Pages exist only for known notes and approved trips; everything else falls through to the 404.
export const AppRoute = Route.union({
  Home: Route.make('/'),
  Gallery: Route.make('/gallery'),
  Trip: Route.make('/gallery/:trip', { params: { trip: member(tripIds) } }),
  Note: Route.make('/:slug', { params: { slug: member(noteSlugs) } }),
  NotFound: Route.make('/*'),
});
export type AppRoute = typeof AppRoute.Type;
