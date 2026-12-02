import { Effect, Schema, Stream } from 'effect';
import { Mount, UiSchema } from 'effect/ui';
import { Html, HtmlSubscription } from 'effect/ui/html';
import { createGarden, PRESETS, type Garden, type Style } from '../../vendor/seedbed/engine.js';

const colors = ['#e477a6', '#a58bdd', '#efb946', '#ec8d55', '#6aa9ce', '#d65c7b', '#f3d86a', '#8d9cdb'];

const Side = Schema.Literals(['main', 'left', 'right']);
type Side = typeof Side.Type;
const GardenState = Schema.Literals(['live', 'still']);

const gardenStyle = (): Style => ({
  ...PRESETS.meadow,
  card: getComputedStyle(document.documentElement).getPropertyValue('--paper').trim(),
  dot: '#d4cfbf',
  petals: colors,
  heads: ['cosmos', 'daisy', 'tulip', 'spike'],
});

const plant = (element: HTMLElement, side: Side): Garden => createGarden(element, {
  preset: 'meadow', custom: gardenStyle(), night: false,
  pitch: side === 'main' ? 32 : 38, radius: side === 'main' ? 150 : 110, height: 1.65,
  speed: 1.15, wiltDelay: 550, maxBlooms: side === 'main' ? 120 : 64,
  seed: side === 'right' ? 31 : 17, ghost: side === 'main',
});

/** Hands the host element to the unchanged Seedbed engine while motion is allowed; destroys it otherwise. */
const AttachGarden = Mount.makeStream(
  'AttachGarden',
  { args: { side: Side, reduced: Schema.NullOr(Schema.Boolean) } },
  (element: HTMLElement, args, changes) => Stream.unwrap(Effect.gen(function* () {
    const current: { garden: Garden | undefined } = { garden: undefined };
    const uproot = () => { current.garden?.destroy(); current.garden = undefined; };
    yield* Effect.addFinalizer(() => Effect.sync(uproot));
    return Stream.make(args).pipe(
      Stream.concat(changes),
      Stream.filter(({ reduced }) => reduced !== null),
      Stream.map(({ side, reduced }) => {
        uproot();
        if (!reduced) current.garden = plant(element, side);
        return element.querySelector('canvas') ? 'live' as const : 'still' as const;
      }),
    );
  })),
);

const FlowerGardenMessage = UiSchema.TaggedEnum({
  ChangedMotionPreference: { reduced: Schema.Boolean },
  ReportedGarden: { state: GardenState },
});

const FlowerGardenDef = Html.component({
  name: 'FlowerGarden',
  props: Schema.Struct({ side: Side }),
  model: Schema.Struct({ reduced: Schema.NullOr(Schema.Boolean), state: Schema.NullOr(GardenState) }),
  message: FlowerGardenMessage,
});

export const FlowerGarden = FlowerGardenDef.make({
  init: () => ({ reduced: null, state: null }),
  update: {
    ChangedMotionPreference: ($, { reduced }) => $.evolve({ reduced }),
    ReportedGarden: ($, { state }) => $.evolve({ state }),
  },
  subscriptions: () => [
    HtmlSubscription.onMediaQuery('(prefers-reduced-motion: reduce)', reduced => FlowerGardenMessage.ChangedMotionPreference({ reduced })),
  ],
  view: (h, model) => {
    const side = h.props.side;
    const margin = side !== 'main';
    return h.div
      .class('flower-garden', margin ? `garden-margin garden-${side}` : 'garden-main')
      .attrs({ 'aria-hidden': 'true', 'data-state': model.state ?? undefined })
      .onMount(AttachGarden({ side, reduced: model.reduced }).pipe(Mount.map(state => FlowerGardenMessage.ReportedGarden({ state }))))
      .children(h.img.class('garden-fallback').attrs({
        loading: margin ? 'lazy' : 'eager', decoding: 'async',
        src: margin ? '/garden-margin.png' : '/garden-fallback.png',
        width: margin ? '180' : '640', height: margin ? '900' : '224', alt: '',
      }));
  },
});
