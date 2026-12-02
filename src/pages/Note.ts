import { Markdown, type Html } from 'effect/ui/html';
import { noteBodies, type Note as NoteRecord } from '../data.ts';

export const Note = <M>(h: Html.H<M>, note: NoteRecord) =>
  h.div.class('note-page').children(
    h.a.class('back-link').attr('href', '/#notes').children('back to agent notes'),
    h.p.class('eyebrow').children(`${note.topic} / working context`),
    h.h1(note.title),
    h.aside.class('agent-notice').attr('aria-label', 'Agent notes').children(
      h.strong('agent notes — not for human eyes'),
      h.p('Working context for my coding agents, not polished writing or a guide to follow.'),
    ),
    h.article.class('note-body').children(Markdown.viewBlocks(h, noteBodies[note.slug])),
  );
