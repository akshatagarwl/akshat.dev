// Static SEO audit of the built site in out/: bun scripts/seo-audit.ts [--metric]
// Checks every page the sitemap lists against search and social-preview conventions,
// prints each failed check, and with --metric prints `METRIC seo_issues=<n>` for autoresearch.
import { existsSync, readFileSync } from 'node:fs';

const ORIGIN = 'https://akshat.dev';
const OUT = 'out';

type Page = {
  url: string; lang: string; title: string; h1: number; headings: number[];
  meta: Map<string, string[]>; canonical: string[]; robots: string; jsonLd: string[];
  images: { alt: string | null; width: boolean; height: boolean }[];
  links: { href: string; text: string }[];
};

const fileFor = (url: string) => {
  const path = url.slice(ORIGIN.length).replace(/\/$/, '');
  return path === '' ? `${OUT}/index.html` : `${OUT}${path}.html`;
};

async function parse(url: string, html: string): Promise<Page> {
  const page: Page = { url, lang: '', title: '', h1: 0, headings: [], meta: new Map(), canonical: [], robots: '', jsonLd: [], images: [], links: [] };
  const add = (key: string, value: string) => page.meta.set(key, [...(page.meta.get(key) ?? []), value]);
  let text: { value: string } | null = null;
  let link: { href: string; text: string } | null = null;
  await new HTMLRewriter()
    .on('html', { element: e => { page.lang = e.getAttribute('lang') ?? ''; } })
    .on('title', { text: t => { page.title += t.text; } })
    .on('h1, h2, h3, h4, h5, h6', { element: e => { const level = Number(e.tagName[1]); page.headings.push(level); if (level === 1) page.h1++; } })
    .on('meta', { element: e => {
      const key = e.getAttribute('property') ?? e.getAttribute('name');
      const content = e.getAttribute('content') ?? '';
      if (key === 'robots') page.robots = content; else if (key) add(key, content);
    } })
    .on('link[rel="canonical"]', { element: e => { page.canonical.push(e.getAttribute('href') ?? ''); } })
    .on('script[type="application/ld+json"]', {
      element: () => { text = { value: '' }; page.jsonLd.push(''); },
      text: t => { if (text) { text.value += t.text; page.jsonLd[page.jsonLd.length - 1] = text.value; } },
    })
    .on('img', { element: e => { page.images.push({ alt: e.getAttribute('alt'), width: e.hasAttribute('width'), height: e.hasAttribute('height') }); } })
    .on('a[href]', {
      element: e => { link = { href: e.getAttribute('href') ?? '', text: e.getAttribute('aria-label') ?? '' }; page.links.push(link); },
      text: t => { if (link) link.text += t.text; },
    })
    .transform(new Response(html)).text();
  page.title = page.title.trim();
  return page;
}

const types = (page: Page): string[] => page.jsonLd.flatMap(raw => {
  try {
    const walk = (node: unknown): string[] => {
      if (Array.isArray(node)) return node.flatMap(walk);
      if (node === null || typeof node !== 'object') return [];
      const type = Object.entries(node).find(([key]) => key === '@type')?.[1];
      const own = typeof type === 'string' ? [type] : Array.isArray(type) ? type.map(String) : [];
      return [...own, ...Object.values(node).flatMap(walk)];
    };
    return walk(JSON.parse(raw));
  } catch { return ['INVALID']; }
});

const sitemap = readFileSync(`${OUT}/sitemap.xml`, 'utf8');
const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, body = '']) => ({
  loc: body.match(/<loc>(.*?)<\/loc>/)?.[1] ?? '', lastmod: /<lastmod>\d{4}-\d{2}-\d{2}/.test(body),
}));
const robots = readFileSync(`${OUT}/robots.txt`, 'utf8');
const pages = await Promise.all(entries.map(({ loc }) => parse(loc, readFileSync(fileFor(loc), 'utf8'))));

const issues: string[] = [];
const check = (ok: boolean, message: string) => { if (!ok) issues.push(message); };
const one = (page: Page, key: string) => { const values = page.meta.get(key) ?? []; return values.length === 1 ? values[0] ?? '' : null; };

check(robots.includes(`Sitemap: ${ORIGIN}/sitemap.xml`), 'robots.txt does not point at the sitemap');
check(existsSync(`${OUT}/404.html`), 'no 404 page');
for (const { loc, lastmod } of entries) check(lastmod, `${loc}: sitemap entry has no <lastmod>`);

const seenTitles = new Map<string, string>(), seenDescriptions = new Map<string, string>();
for (const page of pages) {
  const at = (message: string) => `${page.url}: ${message}`;
  const description = one(page, 'description');
  check(page.lang.startsWith('en'), at('<html> has no lang'));
  check(page.title.length >= 15 && page.title.length <= 60, at(`title is ${page.title.length} chars (want 15-60)`));
  check(description !== null && description.length >= 70 && description.length <= 160, at(`meta description is ${description?.length ?? 'missing or duplicated'} (want one, 70-160 chars)`));
  check(!seenTitles.has(page.title), at(`title duplicates ${seenTitles.get(page.title)}`));
  check(description === null || !seenDescriptions.has(description), at(`description duplicates ${description ? seenDescriptions.get(description) : ''}`));
  seenTitles.set(page.title, page.url); if (description) seenDescriptions.set(description, page.url);
  check(page.canonical.length === 1 && page.canonical[0] === page.url, at(`canonical is ${JSON.stringify(page.canonical)}`));
  check(!/noindex/.test(page.robots), at('listed in the sitemap but noindex'));
  check(page.h1 === 1, at(`${page.h1} <h1> elements`));
  check(page.headings.every((level, i) => i === 0 || level <= (page.headings[i - 1] ?? 1) + 1), at(`heading levels skip: ${page.headings.join(',')}`));
  for (const key of ['og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt', 'og:type', 'og:site_name', 'twitter:card', 'twitter:title', 'twitter:description'])
    check(one(page, key) !== null, at(`${key} is missing or duplicated`));
  check(one(page, 'og:url') === page.url, at('og:url differs from the canonical URL'));
  const found = types(page);
  check(!found.includes('INVALID'), at('JSON-LD does not parse'));
  const home = page.url === ORIGIN;
  if (home) for (const type of ['WebSite', 'Person']) check(found.includes(type), at(`no ${type} structured data`));
  else check(found.includes('BreadcrumbList'), at('no BreadcrumbList structured data'));
  if (!home && !page.url.includes('/gallery')) {
    check(found.some(type => ['Article', 'BlogPosting', 'TechArticle'].includes(type)), at('note has no Article structured data'));
    check(one(page, 'og:type') === 'article', at('note og:type is not article'));
  }
  for (const [i, image] of page.images.entries()) {
    check(image.alt !== null, at(`image ${i + 1} has no alt`));
    check(image.width && image.height, at(`image ${i + 1} has no width/height`));
  }
  for (const { href, text } of page.links) {
    check(text.trim().length > 0, at(`link to ${href} has no text`));
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    const path = href.split(/[?#]/)[0] ?? '';
    const target = path === '/' ? `${OUT}/index.html` : `${OUT}${path.replace(/\/$/, '')}`;
    check(existsSync(target) || existsSync(`${target}.html`) || path === '/links', at(`internal link ${href} is broken`));
  }
}

const checks = pages.length * 30 + entries.length + 2;
for (const issue of issues) console.log(`- ${issue}`);
console.log(`${issues.length} issues on ${pages.length} pages`);
if (process.argv.includes('--metric')) console.log(`METRIC seo_issues=${issues.length}\nMETRIC seo_pages=${pages.length}\nMETRIC seo_checks_approx=${checks}`);
