import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://2027daohang.homes',
  trailingSlash: 'always',
  output: 'static',
  build: {
    format: 'directory'
  },
  integrations: [
    sitemap({
      filter: (page) => {
        if (page.includes('/search/')) return false;
        if (page.includes('/404')) return false;
        return true;
      }
    })
  ]
});
