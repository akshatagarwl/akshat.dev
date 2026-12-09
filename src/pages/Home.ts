import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { links, notes, projects, type Link } from '../data.ts';
import { AppRoute } from '../routes.ts';

const summaries: Readonly<Record<string, string>> = {
  sigiro: 'OpenTelemetry, together.',
  'otelprofile-go': 'Continuous Go profiling.',
  'otelprofile-rs': 'Continuous Rust profiling.',
  linguabench: 'One question. Many languages.',
  anemoia: 'Old films, on a globe.',
  'openelections.in': 'Open-source election software.',
  'transfers.fyi': 'Tracking officer transfers.',
  'tv-setup': 'Consent-first Android TV setup.',
};
const external = { target: '_blank', rel: 'noopener noreferrer' } as const;

const ReadingLink = <M>(h: Html.H<M>, link: Link) =>
  h.li.key(link.url).children(h.a.attrs({ href: link.url, ...external }).children(link.title));

/** The home page; `garden` is the interactive flower bed beneath the introduction. */
export const Home = <M, R>(h: Html.H<M>, garden: View.Input<M, R>) => [
  h.section.class('intro').attr('aria-labelledby', 'intro-title').children(
    h.h1.id('intro-title').children("hey, I'm akshat agarwal"),
    h.p.class('intro-description').children('I use this website as a dumping ground for some of my side projects.'),
    h.a.class('contact').attr('href', 'mailto:hey@akshat.dev').children('say hello'),
    garden,
  ),
  h.section.id('projects').class('content-section').attr('aria-labelledby', 'projects-title').children(
    h.h2.id('projects-title').children('projects'),
    h.ul.class('entry-list').children(projects.map(project => h.li.key(project.url).children(
      h.a.class('entry').attrs({ href: project.url, ...external }).children(
        h.span.class('entry-title').children(project.title),
        h.span.class('description').children(summaries[project.title] ?? project.description),
      ),
    ))),
  ),
  h.section.id('notes').class('content-section').attr('aria-labelledby', 'notes-title').children(
    h.h2.id('notes-title').children('agent notes'),
    h.p.class('section-description').children('agent notes — not for human eyes'),
    h.ul.class('entry-list note-list').children(notes.map(note =>
      h.li.key(note.slug).children(h.a.attr('href', AppRoute.Note.href({ params: { slug: note.slug } })).children(note.title)))),
  ),
  h.section.id('links').class('content-section').attr('aria-labelledby', 'links-title').children(
    h.h2.id('links-title').children('links'),
    h.ul.class('reading-list').children(links.slice(0, 6).map(link => ReadingLink(h, link))),
    h.details.class('more-links').children(
      h.summary(`${links.length - 6} more`),
      h.ul.class('reading-list').children(links.slice(6).map(link => ReadingLink(h, link))),
    ),
  ),
];
