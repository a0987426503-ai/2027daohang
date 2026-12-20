import brandsRaw from '../data/brands.json';
import rankingLockRaw from '../data/rankings.lock.json';
import brandFaqsRaw from '../data/brand-faqs.json';
import siteFaqsRaw from '../data/site-faqs.json';
import publishedArticlesRaw from '../data/articles-published.json';
import { BrandSchema, BrandFaqGroupSchema, PublishedArticleSchema, type Brand, type BrandFaqGroup, type PublishedArticle, type FaqItem } from '../data/schema';

export const SITE = {
  name: '2027 节点导航站',
  url: 'https://2027daohang.homes',
  locale: 'zh-CN',
  description: '2027 节点导航站提供二十家现役服务品牌的统一名录、七十八档归档参考套餐对比、单 GB 成本测算与常见疑问汇编。',
  telegramHandle: '@swbl1100',
  telegramUrl: 'https://t.me/swbl1100',
  dataRefDate: '2026-12-20'
} as const;

export const PRIMARY_NAV = [
  { label: '节点名录', href: '/nodes/' },
  { label: '费率对比', href: '/compare/' },
  { label: '文稿总目', href: '/articles/' },
  { label: '疑问汇编', href: '/qa/' },
  { label: '评测口径', href: '/standards/' }
] as const;

export const brands: Brand[] = brandsRaw.map((b) => BrandSchema.parse(b)).sort((a, b) => a.rank - b.rank);
export const rankingLock = rankingLockRaw;
export const brandFaqGroups: BrandFaqGroup[] = brandFaqsRaw.map((g) => BrandFaqGroupSchema.parse(g));
export const homeFaqs: FaqItem[] = siteFaqsRaw.homeFaqs;
export const hubFaqs: FaqItem[] = siteFaqsRaw.hubFaqs;
export const publishedArticles: PublishedArticle[] = publishedArticlesRaw.map((a) => PublishedArticleSchema.parse(a));

export const totalReferenceTiers = brands.reduce((sum, b) => sum + b.tiers.length, 0);

export const totalArticleFaqs = publishedArticles.reduce((sum, a) => sum + a.faqs.length, 0);
export const totalBrandFaqs = brandFaqGroups.reduce((sum, g) => sum + g.faqs.length, 0);

export function getBrandFaqs(slug: string): FaqItem[] {
  return brandFaqGroups.find((g) => g.slug === slug)?.faqs ?? [];
}

export function getAllUniqueFaqs(): Array<FaqItem & { sourceGroup: string; brandSlug?: string; brandName?: string }> {
  const out: Array<FaqItem & { sourceGroup: string; brandSlug?: string; brandName?: string }> = [];
  for (const f of homeFaqs) out.push({ ...f, sourceGroup: '站点导读' });
  for (const f of hubFaqs) out.push({ ...f, sourceGroup: '口径说明' });
  for (const g of brandFaqGroups) {
    for (const f of g.faqs) {
      out.push({ ...f, sourceGroup: g.name, brandSlug: g.slug, brandName: g.name });
    }
  }
  for (const a of publishedArticles) {
    for (const f of a.faqs) {
      out.push({ ...f, sourceGroup: a.category });
    }
  }
  return out;
}

export function buildFaqJsonLd(faqs: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer
      }
    }))
  };
}
