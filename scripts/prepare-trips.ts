import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { parseTrips } from '../lib/trips';

export async function prepareTrips() {
  const preview = process.env['TRAVEL_PREVIEW'] === '1';
  const draftsOnly = process.env['TRAVEL_PREVIEW_DRAFTS_ONLY'] === '1';
  if (draftsOnly && !preview) throw new Error('TRAVEL_PREVIEW_DRAFTS_ONLY requires TRAVEL_PREVIEW=1.');
  if (preview && (process.env['CI'] || process.env['WORKERS_CI'])) throw new Error('Private travel previews cannot be built for CI/publication.');
  const approved = parseTrips(JSON.parse(await readFile('data/trips.json', 'utf8')));
  if (approved.some(t => t.draft || JSON.stringify(t).includes('/travels/preview/'))) throw new Error('Drafts/preview assets cannot appear in approved trips.');
  // Validate approved records even when isolating a promoted trip's legacy private draft.
  const includedApproved = draftsOnly ? [] : approved;
  // Only generated preview copies are removed; originals and approved assets are never touched.
  await rm('public/travels/preview', { recursive: true, force: true });
  const drafts = preview ? parseTrips(JSON.parse(await readFile('.generated/travel-draft/trips.json', 'utf8'))) : [];
  for (const trip of drafts) {
    if (!trip.draft || includedApproved.some(t => t.id === trip.id)) throw new Error('Preview records must be distinct, explicitly marked drafts.');
    for (const stop of trip.stops) for (const p of stop.photos) {
      const prefix = `/travels/preview/${trip.id}/`;
      if (!p.src.startsWith(prefix) || !p.src.endsWith('-1800.webp')) throw new Error('Preview media must be sanitized generated WebP images.');
      const name = p.src.slice(prefix.length).replace('-1800.webp', '');
      await mkdir(`public${prefix}`, { recursive: true });
      for (const width of [640, 1280, 1800]) await cp(`.generated/travel-draft/media/${name}-${width}.webp`, `public${prefix}${name}-${width}.webp`);
      if (p.original) {
        if (p.original.src !== `${prefix}${name}-original.webp`) throw new Error('Original-quality photos must be sanitized generated WebP copies.');
        await cp(`.generated/travel-draft/media/${name}-original.webp`, `public${p.original.src}`);
      }
    }
    for (const stop of trip.stops) for (const video of stop.videos ?? []) {
      const prefix = `/travels/preview/${trip.id}/`;
      for (const asset of [video.src, video.poster, ...(video.original ? [video.original.src] : []), ...(video.captions ? [video.captions] : [])]) {
        if (!asset.startsWith(prefix) || !/^[a-z0-9-]+\.(mp4|webp|vtt)$/.test(asset.slice(prefix.length))) throw new Error('Preview videos need flat, local sanitized media paths.');
        const source = `.generated/travel-draft/media/${asset.slice(prefix.length)}`;
        if ((await stat(source)).size > 2 * 1024 * 1024 * 1024) throw new Error('Private preview media exceeds its local safety budget. Large videos require separate hosting approval before publication.');
        await mkdir(`public${prefix}`, { recursive: true });
        await cp(source, `public${asset}`);
      }
    }
  }
  await mkdir('.generated', { recursive: true });
  await writeFile('.generated/trips.json', JSON.stringify([...includedApproved, ...drafts]));
  console.log(`Prepared ${includedApproved.length} approved trips${preview ? ` and ${drafts.length} private previews` : '; no draft assets exported'}.`);
}
