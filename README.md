# akshat.dev

A light-only personal website: eight projects, photo-linked travel maps, two agent notes and sixteen reading links. No theme selectors or preference storage. Six reading links are shown initially; a native disclosure opens the remaining ten.

## Existing tools, not a custom animation engine

[Effect UI](https://ui.effect.website) (`effect/ui`, Effect 4 snapshot `f55b719`), Vite 8.4.1, TypeScript 6.0.3, plain CSS and self-hosted fonts. Every page is an Effect UI component tree: Schema models, pure `init`/`update`/`view`, and side effects only in mounts, Subscriptions and Commands. `effect/ui/html/HtmlServerVite` prerenders each route to static HTML and the browser hydrates it; plain links still load whole pages. In `bun run dev`, `@effect/ui-devtools` adds its message-log overlay (bottom right), hot component updates and a local MCP server at `http://127.0.0.1:4774/mcp`; builds ship none of it. Flowers use **[Seedbed's actual MIT-licensed Canvas engine](https://github.com/VedSoni-dev/seedbed)**, vendored unchanged at a pinned commit. See [`vendor/seedbed/README.md`](vendor/seedbed/README.md) for provenance. The former home-grown animation engine has been removed.

An Effect UI mount (`src/components/FlowerGarden.ts`) supplies eight flower colors, mixed cosmos/daisy/tulip/lavender shapes and lifecycle cleanup. Upstream handles seeded plant geometry, growth/wilt continuity, animation frames, visibility and resize. Native touch scrolling is restored with a CSS `pan-y` override. No extra animation framework is needed.

Reduced motion, absent Canvas and no JavaScript show local flower images rendered by the same engine. Old saved preferences are ignored; the whole site stays light even when the OS is dark. No preferences are read or stored.

## Strictness

Following [ronanyeah/effect-ui-vite](https://github.com/ronanyeah/effect-ui-vite): `tsconfig.json` extends `@tsconfig/strictest` with `verbatimModuleSyntax`, and `oxlint.config.ts` bans `any`, type assertions, non-null `!` and `@ts-*` comments across `src`, `lib`, `scripts` and `tests`. Each component's `update` has one handler per message tag, records are decoded through `Schema` where they enter (data files, server state, Markdown), and I/O lives only in mounts, Subscriptions, Commands and entry modules.

## Travel maps

**Only the map:** reuse **MapLibre 6.18.0**'s own Map, Marker, Popup, NavigationControl and ScaleControl, handed the map element by an Effect UI mount, with Protomaps' existing light basemap. No custom Three.js scene, hand-drawn map, separate journal or sidebar. Photo/video pins and standard popups show factual dates. Photos open a native dialog; the native video player stays within the map so an explicitly requested recorded-GPS marker remains visible during playback and seeking. Videos are click-to-play with browser controls; closing stops playback. Nothing autoplays; `preload="none"` asks the browser to defer downloading the clip until playback. Standard controls provide zoom, pan, keyboard navigation and fit; wheel/one-finger touch still scroll the page. There are no automatic camera rides or site-owned animation loops.

The first local prototype uses Taiwan and owner-supplied photographs. Its 3.8MB regional PMTiles archive, fonts, sprites and worker are self-hosted: no visitor requests to map vendors, tokens or map accounts. A generic map-renderer poster and dated image links work without JS/map loading. No invented routes, dates or diary prose. Metadata-free derivatives still need manual review for visible people/private details.

Approved records go in initially empty `data/trips.json`. Until then, the gallery and travel routes are absent from production. Private drafts/media stay ignored and export only to `.generated/travel-export`, never production `out/`. See [`docs/travel-diary.md`](docs/travel-diary.md) for the local preview and review/publication workflow. The older abstract roadside diary remains a tested legacy fallback.

## Run

Enter the Nix dev shell (Node 26 and Bun, with Wrangler telemetry off) with `nix develop`, or let direnv load it with `use flake`:

```sh
bun install --frozen-lockfile
bun run dev                  # http://127.0.0.1:4321, with the Effect UI DevTools overlay
bun run check                # strictest tsc + oxlint (no any, assertions or non-null !)
bun run test:engine           # Seedbed lifecycle + diary/trip validation tests
bun run build                # prepares trips, prerenders every page to out/
bun run preview              # local Cloudflare runtime, port 4321
bunx playwright install chromium
bun run test
bun run render:garden        # optional: regenerate static flower images locally
bun run preview:travel       # private local draft; requires staged media/manifest
bun run test:travel-preview  # opt-in private preview checks; never a public CI fixture
```

Set `PLAYWRIGHT_CHROME_PATH` to an existing Chrome executable instead of installing managed Chromium. Browser tests use isolated profiles, not personal sessions. Stop an existing preview before starting dev on the same port. Vite/Wrangler run under Node; Bun manages dependencies and runs the scripts. Agent notes compile from `content/*.md` with `effect/ui/html/MarkdownVite`. Build-tool telemetry is disabled.

## Boundaries

Flowers stay in the empty home scene and desktop margins, not over text. Notes remain at `/tv` and `/qin`; `/links` redirects to `/#links`. Essential content, links and the reading disclosure work without JavaScript. Agent notes explicitly say **agent notes — not for human eyes**: public working context, not private storage or polished guides.

No account API, analytics, remote fonts, tokens or permission prompts. Do not publish credentials, device identifiers, account profiles, signing keys, personal channel lists or private exceptions. Seedbed's account/store/API/telemetry code is not included.

See [`docs/verification.md`](docs/verification.md) for checks and limitations. Code is MIT; third-party and font licenses are in `public/licenses/`. Personal travel photographs/videos are not covered by the code license. OpenStreetMap-derived map data is ODbL; Protomaps/MapLibre notices and provenance are in `public/maps/README.md` and `public/licenses/`.

## Deployment

Cloudflare Worker `akshat-dev` serves static `out/` on `akshat.dev` with the existing headers and redirects. A second tiny Worker, `akshat-dev-www` (`workers/www/`), owns `www.akshat.dev` and answers every request with a 301 to the same path on the apex. Pushing master does not deploy: the Workers have no Git build. Deploy verified master with `bun run deploy`: it builds, runs the publication guard, then `cf deploy out` (settings in `cloudflare.config.ts`) and `cf deploy` in `workers/www` (its own `cloudflare.config.ts`), and finally `bun run indexnow`, which submits every sitemap URL to IndexNow (Bing and other participating engines) using the public key file in `public/`. It uses the pinned `cf` CLI and its `cf auth login` session or `CLOUDFLARE_API_TOKEN`. `wrangler.jsonc` remains only for `bun run preview` and the Playwright server. Shared history replacement still requires explicit approval: keep the private recovery bundle/original working tree, use an exact remote-SHA lease and never push an empty intermediate repository.
