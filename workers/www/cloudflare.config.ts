import { defineConfig } from 'cf/config';

// The redirect Worker for www.akshat.dev, deployed with `cf deploy` from this directory.
export default defineConfig({
  worker: {
    name: 'akshat-dev-www',
    compatibilityDate: '2026-11-13',
    entrypoint: './index.ts',
    workersDev: false,
    previewUrls: false,
    domains: ['www.akshat.dev'],
  },
});
