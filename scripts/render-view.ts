import { Effect, Schema } from 'effect';
import type { View } from 'effect/ui';
import { Html, HtmlServer } from 'effect/ui/html';

/** Server-renders a view function to static HTML, without hydration markers, for build-time checks and fixtures. */
export function renderView(view: (h: Html.H<never>) => View.Input<never>): Promise<string> {
  const Fixture = Html.component({ name: 'Fixture', model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: $ => $.model,
    view: h => h.div.attr('data-fixture', '').children(view(h)),
  });
  return Effect.runPromise(HtmlServer.renderToHtml(Fixture, {}, { static: true })).then(({ html }) =>
    html.replace(/<!--[^>]*-->/g, '').replace(/^<div data-fixture(?:="")?>/, '').replace(/<\/div>$/, ''));
}
