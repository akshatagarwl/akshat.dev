import { mkdir, writeFile } from 'node:fs/promises';
import { prepareTrips } from './prepare-trips';

// Agent notes compile from content/*.md through effect/ui's MarkdownVite plugin at build time.
await mkdir('.generated', { recursive: true });
await writeFile('.generated/site.json', JSON.stringify({ preview: process.env['TRAVEL_PREVIEW'] === '1' }));
await prepareTrips();
