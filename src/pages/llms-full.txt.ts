import type { APIRoute } from 'astro';
import { SITE, brands, getAllUniqueFaqs } from '../lib/site';
import { getCycleLabel, getTierPricing, formatCny } from '../data/schema';

export const GET: APIRoute = () => {
  const lines = [
    `# ${SITE.name} — Full Reference Index`,
    '',
    `Site: ${SITE.url}/`,
    `Contact (Telegram): ${SITE.telegramHandle} (${SITE.telegramUrl})`,
    `Disclosure: Rankings follow a disclosed fixed/persisted-random display order and do not represent independent speedtest rankings. Affiliate links retain original parameters and are marked sponsored.`,
    '',
    '## 20 Core Brands & 78 Archived Reference Tiers (2026-12)',
    ''
  ];
  for (const b of brands) {
    lines.push(`### #${b.rank} ${b.name} (${SITE.url}/nodes/${b.slug}/)`);
    lines.push(`- Line: ${b.lineType} | Protocols: ${b.protocols.join(', ')}`);
    lines.push(`- Official URL: ${b.officialUrl ?? 'not disclosed'}`);
    lines.push(`- Affiliate URL: ${b.affiliateUrl}`);
    lines.push(`- Promo Code: ${b.promoCode ?? 'none'}`);
    for (const t of b.tiers) {
      const p = getTierPricing(t, b.promoCode);
      const promoNote = p.hasPromo
        ? `8折实付 ¥${formatCny(p.finalPrice)}${p.isMonthlyEquiv ? ` (月均 ¥${formatCny(p.monthlyEquivFinal)}/月, 非月付)` : ''}`
        : `无公开优惠码${p.isMonthlyEquiv ? ` (月均 ¥${formatCny(p.monthlyEquivFinal)}/月, 非月付)` : ''}`;
      lines.push(`  - ${t.name} | ${getCycleLabel(t.cycle)} | 原价 ¥${formatCny(t.priceCny)} | ${promoNote} | ${t.trafficGb}GB | ${t.resetRule}`);
    }
    lines.push('');
  }
  lines.push(`## Published Unique FAQs (${getAllUniqueFaqs().length})`);
  for (const f of getAllUniqueFaqs()) {
    lines.push(`- **${f.question}**: ${f.answer}`);
  }
  return new Response(lines.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
};
