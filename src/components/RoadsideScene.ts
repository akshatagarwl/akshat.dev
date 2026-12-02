import { Bike, MountainSnow, Shell, Sprout, Waves } from 'lucide';
import type { Html } from 'effect/ui/html';
import { Icon } from './Icon.ts';

const at = (x: number, y: number, width: number, height: number) =>
  ({ x: String(x), y: String(y), width: String(width), height: String(height) });

/** An imagined landscape, not a map or a claim about places visited. */
export const RoadsideScene = <M>(h: Html.H<M>) => {
  const road = 'M24 166C88 166 70 111 145 114S190 204 274 163 300 62 389 96 458 153 515 118 560 56 614 76';
  return h.div.class('roadside-scene').attr('aria-hidden', 'true').children(
    h.svg.attrs({ viewBox: '0 0 640 230', fill: 'none' }).class('roadside-drawing').children(
      h.g.class('mountain-ink').children(
        Icon(h, 'mountain-snow', MountainSnow, { strokeWidth: 0.8, attrs: at(51, 25, 83, 83) }),
        h.path.attr('d', 'M14 112q55-18 125-3m-110 14q68-13 104-3m-79 13 58-4'),
      ),
      h.g.class('field-ink').children(
        Icon(h, 'sprout', Sprout, { strokeWidth: 1, attrs: at(272, 86, 21, 21) }),
        h.path.attr('d', 'm237 91 2-5m10 13 3-3m-12-23 2-4m29 137 2-5m14-2 3-4m10 14 2-5'),
      ),
      h.g.class('shore-ink').children(
        Icon(h, 'waves', Waves, { strokeWidth: 0.8, attrs: at(493, 151, 78, 42) }),
        Icon(h, 'shell', Shell, { strokeWidth: 1, attrs: at(581, 129, 18, 18) }),
        h.path.attr('d', 'M462 162q-20 18-15 36m16-20q-10 12-8 26m-14-50q-21 18-16 41'),
      ),
      h.path.class('road-bed').attr('d', road),
      h.path.class('road-inner').attr('d', road),
      h.path.class('road-progress').attrs({ d: road, pathLength: '1' }),
      h.g.class('road-bicycle').children(Icon(h, 'bike', Bike, { strokeWidth: 1.35, attrs: at(-12, -20, 24, 24) })),
      h.g.class('road-seeds').children(
        h.circle.attrs({ cx: '174', cy: '50', r: '2' }),
        h.circle.attrs({ cx: '186', cy: '42', r: '1' }),
        h.circle.attrs({ cx: '425', cy: '61', r: '1.5' }),
      ),
    ),
  );
};
