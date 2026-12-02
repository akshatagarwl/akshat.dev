import type { IconNode } from 'lucide';
import type { Html } from 'effect/ui/html';

type Attributes = Readonly<Record<string, string>>;
const strings = (attributes: Readonly<Record<string, string | number | undefined>>): Attributes =>
  Object.fromEntries(Object.entries(attributes).flatMap(([name, value]) => value === undefined ? [] : [[name, String(value)]]));

const shape = <M>(h: Html.H<M>, [tag, attributes]: IconNode[number]) => {
  const values = strings(attributes);
  switch (tag) {
    case 'path': return h.path.attrs(values);
    case 'circle': return h.circle.attrs(values);
    case 'ellipse': return h.ellipse.attrs(values);
    case 'line': return h.line.attrs(values);
    case 'polyline': return h.polyline.attrs(values);
    case 'polygon': return h.polygon.attrs(values);
    case 'rect': return h.rect.attrs(values);
    default: throw new Error(`Unsupported Lucide shape: ${tag}`);
  }
};

/** A pinned Lucide icon node, drawn with lucide-react's default SVG attributes and class names. */
export const Icon = <M>(h: Html.H<M>, name: string, node: IconNode, options: { readonly size?: number; readonly strokeWidth?: number; readonly className?: string; readonly attrs?: Attributes } = {}) => {
  const size = String(options.size ?? 24);
  return h.svg
    .attrs({
      xmlns: 'http://www.w3.org/2000/svg', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
      stroke: 'currentColor', 'stroke-width': String(options.strokeWidth ?? 2), 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      ...options.attrs,
    })
    .class(`lucide lucide-${name}`, options.className)
    .attr('aria-hidden', 'true')
    .children(node.map(part => shape(h, part)));
};
