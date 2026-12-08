import { Schema } from 'effect';
import { Markdown } from 'effect/ui/html';
import linksJson from '../data/links.json' with { type: 'json' };
import notesJson from '../data/notes.json' with { type: 'json' };
import projectsJson from '../data/projects.json' with { type: 'json' };
import siteJson from '../.generated/site.json' with { type: 'json' };
import tripsJson from '../.generated/trips.json' with { type: 'json' };
import { parseTrips, type Trip } from '../lib/trips.ts';

// Every record is trusted local content, decoded through its Schema once, at module load.
const Project = Schema.Struct({ title: Schema.String, url: Schema.String, description: Schema.String, category: Schema.String });
const Link = Schema.Struct({ title: Schema.String, url: Schema.String });
export type Link = typeof Link.Type;
const NoteSlug = Schema.Literals(['tv', 'qin']);
export type NoteSlug = typeof NoteSlug.Type;
const Note = Schema.Struct({ slug: NoteSlug, title: Schema.String, description: Schema.String, topic: Schema.String });
export type Note = typeof Note.Type;
/** First and latest commit day of each page's sources, written by scripts/prepare-content.ts. */
const PageDates = Schema.Struct({ published: Schema.String, modified: Schema.String });
const Site = Schema.Struct({ preview: Schema.Boolean, dates: Schema.Record(Schema.String, PageDates) });

export const projects = Schema.decodeUnknownSync(Schema.Array(Project))(projectsJson);
export const links = Schema.decodeUnknownSync(Schema.Array(Link))(linksJson);
export const notes = Schema.decodeUnknownSync(Schema.Array(Note))(notesJson);
export const site = Schema.decodeUnknownSync(Site)(siteJson);
export const trips: ReadonlyArray<Trip> = parseTrips(tripsJson);

const NoteModule = Schema.Struct({ default: Schema.Unknown });
const noteModules = import.meta.glob('../content/*.md', { eager: true });
const noteDocument = (slug: NoteSlug) =>
  Markdown.decodeDocument(Schema.decodeUnknownSync(NoteModule)(noteModules[`../content/${slug}.md`]).default);
export const noteBodies: Readonly<Record<NoteSlug, Markdown.Document>> = { tv: noteDocument('tv'), qin: noteDocument('qin') };

export const noteSlugs = notes.map(note => note.slug);
export const tripIds = trips.map(trip => trip.id);
export const findNote = (slug: string) => notes.find(note => note.slug === slug);
export const findTrip = (id: string) => trips.find(trip => trip.id === id);
