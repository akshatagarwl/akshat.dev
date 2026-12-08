import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { prepareTrips } from './prepare-trips';

// Dates of the first and latest commit touching a page's source files (YYYY-MM-DD), from git history at build time.
// Pages whose sources have no history (untracked files, no git) get no dates rather than invented ones.
const commitDays = (files: ReadonlyArray<string>) => {
  const result = Bun.spawnSync(['git', 'log', '--format=%cs', '--', ...files], { stderr: 'ignore' });
  return result.success ? result.stdout.toString().split('\n').filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day)) : [];
};
const pageDates = (files: ReadonlyArray<string>) => {
  const days = commitDays(files);
  const modified = days[0], published = days.at(-1);
  return modified && published ? [{ published, modified }] : [];
};

const ids = (records: unknown) => Array.isArray(records)
  ? records.flatMap(record => typeof record === 'object' && record !== null && 'id' in record && typeof record.id === 'string' ? [record.id] : [])
  : [];
const slugs = (records: unknown) => Array.isArray(records)
  ? records.flatMap(record => typeof record === 'object' && record !== null && 'slug' in record && typeof record.slug === 'string' ? [record.slug] : [])
  : [];
const sources: Record<string, ReadonlyArray<string>> = {
  '/': ['data/projects.json', 'data/links.json', 'src/pages/Home.ts'],
  ...Object.fromEntries(slugs(JSON.parse(await readFile('data/notes.json', 'utf8'))).map(slug => [`/${slug}`, [`content/${slug}.md`]])),
  '/gallery': ['data/trips.json'],
  ...Object.fromEntries(ids(JSON.parse(await readFile('data/trips.json', 'utf8'))).map(id => [`/gallery/${id}`, ['data/trips.json', `public/travels/${id}`]])),
};
const dates = Object.fromEntries(Object.entries(sources).flatMap(([path, files]) => pageDates(files).map(date => [path, date])));

// Agent notes compile from content/*.md through effect/ui's MarkdownVite plugin at build time.
await mkdir('.generated', { recursive: true });
await writeFile('.generated/site.json', JSON.stringify({ preview: process.env['TRAVEL_PREVIEW'] === '1', dates }));
await prepareTrips();
