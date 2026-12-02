import type { Html } from 'effect/ui/html';

export const NotFound = <M>(h: Html.H<M>) =>
  h.section.class('not-found').children(
    h.p.class('eyebrow').children('off the beaten path / 404'),
    h.h1('nothing growing here. yet.'),
    h.p("This page isn't here."),
    h.a.class('back-link').attr('href', '/').children('back home'),
  );
