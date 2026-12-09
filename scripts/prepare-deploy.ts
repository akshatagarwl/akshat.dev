import { Schema } from 'effect';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { parseTrips } from '../lib/trips';

// Crawler files for the static export, matching what the Next.js export generated.
const trips = parseTrips(JSON.parse(await readFile('.generated/trips.json', 'utf8'))).filter(trip => !trip.draft);
const Notes = Schema.Array(Schema.Struct({ slug: Schema.String, title: Schema.String, description: Schema.String }));
const Projects = Schema.Array(Schema.Struct({ title: Schema.String, url: Schema.String, description: Schema.String }));
const projects = Schema.decodeUnknownSync(Projects)(JSON.parse(await readFile('data/projects.json', 'utf8')));
const notes = Schema.decodeUnknownSync(Notes)(JSON.parse(await readFile('data/notes.json', 'utf8')));
const Dates = Schema.Struct({ dates: Schema.Record(Schema.String, Schema.Struct({ modified: Schema.String })) });
const { dates } = Schema.decodeUnknownSync(Dates)(JSON.parse(await readFile('.generated/site.json', 'utf8')));
const paths = ['/', ...notes.map(note => `/${note.slug}`), ...(trips.length ? ['/gallery', ...trips.map(trip => `/gallery/${trip.id}`)] : [])];
const lastmod = (path: string) => { const modified = dates[path]?.modified; return modified ? `\n<lastmod>${modified}</lastmod>` : ''; };
await writeFile('out/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(path => `<url>\n<loc>https://akshat.dev${path === '/' ? '' : path}</loc>${lastmod(path)}\n</url>`).join('\n')}
</urlset>
`);
// The gallery moved from /travels; exact-path redirects keep old links working without touching /travels/... media.
if (trips.length) {
  const moved = ['', ...trips.map(trip => `/${trip.id}`)].map(path => `/travels${path} /gallery${path} 301`).join('\n');
  await writeFile('out/_redirects', `${(await readFile('out/_redirects', 'utf8')).trimEnd()}\n${moved}\n`);
}
await writeFile('out/robots.txt', 'User-Agent: *\nAllow: /\n\nSitemap: https://akshat.dev/sitemap.xml\n');
// llms.txt (https://llmstxt.org): a plain-Markdown map of the site for AI answer engines, built from the same data as the pages.
const llms = [
  '# Akshat Agarwal',
  '> Personal website of Akshat Agarwal (akshat.dev): side projects in OpenTelemetry, observability and profiling, civic tech, agent notes and travel maps.',
  'Profiles: [GitHub](https://github.com/akshatagarwl), [X](https://x.com/akshatagarwl), [LinkedIn](https://www.linkedin.com/in/akshatagarwl/), [Gravatar](https://gravatar.com/akshataga). Email: hey@akshat.dev.',
  '## Projects',
  projects.map(project => `- [${project.title}](${project.url}): ${project.description}`).join('\n'),
  '## Notes',
  notes.map(note => `- [${note.title}](https://akshat.dev/${note.slug}): ${note.description}`).join('\n'),
  ...(trips.length ? ['## Gallery', ['- [Gallery](https://akshat.dev/gallery): photos and videos from trips, pinned on a map.', ...trips.map(trip => `- [${trip.title}](https://akshat.dev/gallery/${trip.id})`)].join('\n')] : []),
];
await writeFile('out/llms.txt', `${llms.join('\n\n')}\n`);

// Preserve the configuration path used by the previous vinext deployment.
// Both the root config and this alias publish the same static out/ directory.
const Config = Schema.StructWithRest(Schema.Struct({ assets: Schema.Record(Schema.String, Schema.Unknown) }), [Schema.Record(Schema.String, Schema.Unknown)]);
const config = Schema.decodeUnknownSync(Config)(Bun.JSONC.parse(await readFile('wrangler.jsonc', 'utf8')));
await mkdir('dist/server', { recursive: true });
await writeFile('dist/server/wrangler.json', JSON.stringify({
  ...config,
  $schema: '../../node_modules/wrangler/config-schema.json',
  assets: { ...config.assets, directory: '../../out' },
}, null, 2) + '\n');
if (process.env['TRAVEL_PREVIEW'] === '1') {
  // The production Wrangler config can never pick up a private preview by accident.
  await mkdir('.generated', { recursive: true });
  await rm('.generated/travel-export', { recursive: true, force: true });
  await rename('out', '.generated/travel-export');
  console.log('Private travel export isolated in .generated/travel-export; production out/ absent.');
} else {
  console.log('Prepared static deployment config at dist/server/wrangler.json.');
}
