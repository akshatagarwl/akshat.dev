import type { Html } from 'effect/ui/html';

/** seedbed's mark: a 3x3 dot grid where one dot has grown into a flower. Dots in the ink, the flower in the accent. */
export const Mark = <M>(h: Html.H<M>, size = 22) => {
  const dots = [[4, 4], [12, 4], [20, 4], [4, 12], [20, 12], [4, 20], [12, 20], [20, 20]] as const;
  return h.svg.attrs({ width: String(size), height: String(size), viewBox: '0 0 24 24', 'aria-hidden': 'true' }).children(
    dots.map(([x, y]) => h.circle.attrs({ cx: String(x), cy: String(y), r: '1.9', fill: 'currentColor' })),
    h.g.attr('fill', 'var(--accent, #2f5a2f)').children(
      [0, 72, 144, 216, 288].map(r => h.ellipse.attrs({ cx: '12', cy: '9.1', rx: '1.9', ry: '2.9', transform: `rotate(${r} 12 12)` })),
    ),
    h.circle.attrs({ cx: '12', cy: '12', r: '1.8', fill: 'var(--bg, #f4f0e6)' }),
  );
};
