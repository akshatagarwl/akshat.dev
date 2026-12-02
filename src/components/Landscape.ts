import type { Html } from 'effect/ui/html';

export const Margins = <M>(h: Html.H<M>) =>
  h.div.class('margins').attr('aria-hidden', 'true').children(
    h.svg.attrs({ viewBox: '0 0 1440 1100', preserveAspectRatio: 'xMidYMin slice', fill: 'none' }).children(
      h.path.class('margin-botanical').attr('d', 'M86 840c55-120 3-220 56-320S164 260 115 90M135 536q-58-8-65-74 67 10 65 74Zm-8-197q54-9 69-76-72 9-69 76ZM1305 180c-49 132 32 201-7 342s-10 260 59 364m-51-434q54-6 73-68-76-1-73 68Zm-14 226q-57-2-65-71 72 10 65 71Z'),
    ),
  );
