import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

import sitemap from '@astrojs/sitemap';

export default defineConfig({
  vite: {
    plugins: [tailwindcss()],
    // The three.js chunk (~540 kB minified) is loaded lazily after first paint.
    build: { chunkSizeWarningLimit: 600 },
  },

  site: 'https://soeukbondol.cv',
  base: '/',
  output: 'static',
  integrations: [sitemap()],
});