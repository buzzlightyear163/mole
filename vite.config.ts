import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { config } from './src/config';

// titel/beskrivning/färg i index.html hämtas från src/config.ts
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'coin-meta',
      transformIndexHtml: (html) =>
        html
          .replace(/%TITLE%/g, config.title)
          .replace(/%DESCRIPTION%/g, config.description)
          .replace(/%BG%/g, config.colors.bg)
          .replace(/%OG%/g, (config.siteUrl || '') + '/assets/og.jpg'),
    },
  ],
  server: { host: true, open: true },
});
