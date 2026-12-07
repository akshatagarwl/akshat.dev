import { defineConfig } from 'cf/config';

// Production Worker for akshat.dev: static assets only, deployed with `cf deploy out`.
// wrangler.jsonc stays only for `bun run preview` and the Playwright server.
export default defineConfig({
  worker: {
    name: 'akshat-dev',
    compatibilityDate: '2026-11-13',
    workersDev: false,
    previewUrls: false,
    assets: { notFoundHandling: '404-page' },
    domains: ['akshat.dev'],
  },
});
