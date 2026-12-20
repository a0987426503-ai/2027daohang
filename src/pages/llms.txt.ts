import type { APIRoute } from 'astro';
import { SITE, brands, totalReferenceTiers, getAllUniqueFaqs, publishedArticles } from '../lib/site';

export const GET: APIRoute = () => {
  const lines = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.description}`,
    '',
    `Canonical URL: ${SITE.url}/`,
    `Reference Snapshot Date: ${SITE.dataRefDate}`,
    `Core Brands: ${brands.length}`,
    `Archived Reference Tiers: ${totalReferenceTiers}`,
    `Published Articles: ${publishedArticles.length}`,
    `Unique Published FAQs: ${getAllUniqueFaqs().length}`,
    '',
    '## Primary Sections',
    `- [首页](${SITE.url}/)`,
    `- [节点名录](${SITE.url}/nodes/)`,
    `- [费率对比](${SITE.url}/compare/)`,
    `- [文稿总目](${SITE.url}/articles/)`,
    `- [疑问汇编](${SITE.url}/qa/)`,
    `- [评测口径](${SITE.url}/standards/)`,
    `- [商业推广披露](${SITE.url}/disclosure/)`,
    `- [联系与勘误](${SITE.url}/contact/)`,
    '',
    '## Brands',
    ...brands.map((b) => `- [#${b.rank} ${b.name}](${SITE.url}/nodes/${b.slug}/): ${b.lineType}, ${b.protocols.join('/')}, ${b.tiers.length} reference tiers`)
  ];
  return new Response(lines.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
};
