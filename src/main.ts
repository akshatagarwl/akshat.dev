import { Effect, Layer, Option, Schema } from 'effect';
import { HtmlHydrate } from 'effect/ui/html';
import { App } from './App.ts';
import { AppRoute } from './routes.ts';

// The server-rendered state the prerender embedded, decoded at the boundary.
const RenderedState = Schema.fromJsonString(Schema.StructWithRest(Schema.Struct({
  '~deferred': Schema.optional(Schema.Array(Schema.String)),
  '~query': Schema.optional(Schema.Unknown),
  '~props': Schema.optional(Schema.Unknown),
  '~reported': Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
  '~static': Schema.optional(Schema.Boolean),
  '~key': Schema.optional(Schema.String),
}), [Schema.Record(Schema.String, Schema.Unknown)]));

// Plain links load whole pages, as the static export always has: each page hydrates its own server-rendered tree.
const root = document.getElementById('root');
const state = Schema.decodeUnknownOption(RenderedState)(document.getElementById('state')?.textContent ?? '');
const route = AppRoute.parse(`${location.pathname}${location.search}`);

if (root === null || Option.isNone(state) || Option.isNone(route)) {
  console.error('Missing the server-rendered page or its state; the static page stays usable without scripts.');
} else {
  Layer.launch(HtmlHydrate.hydrate(App, { route: route.value }, root, state.value)).pipe(Effect.runFork);
}
