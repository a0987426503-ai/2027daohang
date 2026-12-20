import type { APIRoute } from 'astro';
import { SITE, brands, publishedArticles } from '../lib/site';

export const GET: APIRoute = () => {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const items = [
    ...publishedArticles.map((a) => `
    <item>
      <title>${esc(a.title)}</title>
      <link>${SITE.url}/articles/${a.slug}/</link>
      <guid>${SITE.url}/articles/${a.slug}/</guid>
      <description>${esc(a.summary)}</description>
      <pubDate>${new Date(a.datePublished).toUTCString()}</pubDate>
    </item>`),
    ...brands.slice(0, 10).map((b) => `
    <item>
      <title>${esc(`${b.name}档案与参考套餐（第 ${b.rank} 名）`)}</title>
      <link>${SITE.url}/nodes/${b.slug}/</link>
      <guid>${SITE.url}/nodes/${b.slug}/</guid>
      <description>${esc(b.summary)}</description>
      <pubDate>${new Date(b.lastUpdated).toUTCString()}</pubDate>
    </item>`)
  ].join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${esc(SITE.name)}</title>
    <link>${SITE.url}/</link>
    <description>${esc(SITE.description)}</description>
    <language>zh-cn</language>${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' }
  });
};
