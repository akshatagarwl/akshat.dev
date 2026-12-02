import { DevToolsVite } from '@effect/ui-devtools/node';
import { Schema } from 'effect';
import { plugin as htmlServer } from 'effect/ui/html/HtmlServerVite';
import { markdown } from 'effect/ui/html/MarkdownVite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    // Dev only: the DevTools overlay, hot component updates and the local MCP server.
    DevToolsVite.plugin({ overlay: { position: 'BottomRight' } }),
    // Agent notes in content/*.md compile to Markdown documents at build time.
    markdown({ frontmatter: Schema.Struct({ title: Schema.String, description: Schema.String, topic: Schema.String }) }),
    // Renders every page in `vite dev` and prerenders the static export in `vite build`.
    htmlServer({ entry: '/src/entry.server.ts', origin: 'https://akshat.dev' }),
  ],
  // MapLibre (~1.1 MB) is its own lazy chunk, loaded only when a trip map scrolls into view.
  build: { outDir: 'out', emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 1200 },
  server: { host: '127.0.0.1', port: 4321, strictPort: true },
  preview: { host: '127.0.0.1', port: 4321, strictPort: true },
});
