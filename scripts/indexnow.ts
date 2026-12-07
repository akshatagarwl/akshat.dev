import { readdir, readFile } from 'node:fs/promises';

// Tells IndexNow engines (Bing, Yandex, Seznam, Naver, Yep) about every URL in the deployed sitemap.
// The key is public by design: https://akshat.dev/<key>.txt proves this site owns it.
const HOST = 'akshat.dev';
const keyFile = (await readdir('public')).find(name => /^[0-9a-f]{32}\.txt$/.test(name));
if (keyFile === undefined) throw new Error('No IndexNow key file (public/<32 hex>.txt).');
const key = keyFile.slice(0, -4);
const urlList = [...(await readFile('out/sitemap.xml', 'utf8')).matchAll(/<loc>([^<]+)<\/loc>/g)].flatMap(match => match[1] ?? []);
if (urlList.length === 0) throw new Error('out/sitemap.xml lists no URLs; run bun run build first.');

const response = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${keyFile}`, urlList }),
});
// 200 = accepted, 202 = accepted while the key is being validated.
if (response.status !== 200 && response.status !== 202) throw new Error(`IndexNow answered ${response.status}: ${await response.text()}`);
console.log(`IndexNow accepted ${urlList.length} URLs (HTTP ${response.status}).`);
