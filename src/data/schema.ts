import { z } from 'zod';

export const BillingCycleSchema = z.enum(['monthly', 'annual', 'onetime', 'custom']);

export const PlanTierSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  cycle: BillingCycleSchema,
  priceCny: z.number().positive(),
  trafficGb: z.number().positive(),
  resetRule: z.string().min(1),
  status: z.enum(['reference_active', 'cancelled_history']).default('reference_active'),
  sourceNote: z.string().min(1)
});

export const BrandSchema = z.object({
  rank: z.number().int().min(1).max(20),
  slug: z.string().min(1),
  name: z.string().min(1),
  rankRule: z.enum([
    'fixed_rank_1',
    'fixed_rank_2',
    'fixed_rank_3',
    'persisted_random_4_to_6',
    'fixed_rank_7',
    'fixed_rank_8',
    'fixed_rank_9',
    'persisted_random_10_to_20'
  ]),
  officialUrl: z.url().nullable(),
  affiliateUrl: z.url().refine((u) => !u.includes('/go/'), 'Must be direct affiliate link, no /go/ gateway').refine((u) => u.includes('#/?code='), 'Must preserve #/?code= parameter'),
  inviteCode: z.string().min(1),
  promoCode: z.string().nullable(),
  lineType: z.string().min(1),
  protocols: z.array(z.string().min(1)).min(1),
  summary: z.string().min(10),
  bestFor: z.array(z.string().min(1)).min(1),
  caveats: z.string().min(5),
  verifiedScope: z.string().min(1),
  lastUpdated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tiers: z.array(PlanTierSchema).min(1)
});

export const RankingLockSchema = z.object({
  site: z.url(),
  seed: z.string().min(1),
  generatedAt: z.string().min(1),
  policy: z.string().min(1),
  order: z.array(z.object({
    rank: z.number().int().min(1).max(20),
    slug: z.string().min(1),
    name: z.string().min(1),
    rule: z.string().min(1)
  })).length(20)
});

export const FaqItemSchema = z.object({
  id: z.string().min(1),
  category: z.string().min(1),
  question: z.string().min(6),
  answer: z.string().min(50)
});

export const BrandFaqGroupSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  faqs: z.array(FaqItemSchema).length(10)
});

export const ArticleSectionSchema = z.object({
  heading: z.string().min(2),
  paragraphs: z.array(z.string().min(10)).min(1),
  bullets: z.array(z.string().min(4)).optional(),
  table: z.object({
    headers: z.array(z.string().min(1)).min(2),
    rows: z.array(z.array(z.string())).min(1)
  }).optional()
});

export const PublishedArticleSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(5),
  seoTitle: z.string().min(5),
  description: z.string().min(15),
  summary: z.string().min(15),
  directAnswer: z.string().min(30),
  category: z.string().min(1),
  articleType: z.string().min(2),
  searchIntent: z.string().min(2),
  primaryKeyword: z.string().min(2),
  tags: z.array(z.string()).default([]),
  datePublished: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dateModified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  readingMinutes: z.number().int().min(3).max(40),
  sections: z.array(ArticleSectionSchema).min(3),
  relatedLinks: z.array(z.object({
    label: z.string().min(2),
    href: z.string().min(1)
  })).min(2),
  references: z.array(z.object({
    label: z.string().min(2),
    note: z.string().min(4)
  })).min(1),
  faqs: z.array(FaqItemSchema).length(10)
});

export type Brand = z.infer<typeof BrandSchema>;
export type PlanTier = z.infer<typeof PlanTierSchema>;
export type FaqItem = z.infer<typeof FaqItemSchema>;
export type BrandFaqGroup = z.infer<typeof BrandFaqGroupSchema>;
export type PublishedArticle = z.infer<typeof PublishedArticleSchema>;

export function countChineseChars(text: string): number {
  const matches = text.match(/[\u4e00-\u9fff]/g);
  return matches ? matches.length : 0;
}

export function getCycleLabel(cycle: PlanTier['cycle']): string {
  switch (cycle) {
    case 'monthly': return '月付';
    case 'annual': return '年付';
    case 'onetime': return '一次性不限时';
    case 'custom': return '周期总量';
  }
}

export function computePricePerGb(tier: PlanTier): number {
  const effectiveGb = tier.cycle === 'annual' ? tier.trafficGb * 12 : tier.trafficGb;
  return Number((tier.priceCny / effectiveGb).toFixed(3));
}

export function getLowestMonthlyPrice(brand: Brand): number | null {
  const monthly = brand.tiers.filter((t) => t.status === 'reference_active' && t.cycle === 'monthly');
  if (!monthly.length) return null;
  return Math.min(...monthly.map((t) => t.priceCny));
}

export function getLowestOverallPrice(brand: Brand): number {
  const active = brand.tiers.filter((t) => t.status === 'reference_active');
  return Math.min(...active.map((t) => t.priceCny));
}

export function getLowestMonthlyEquivalent(brand: Brand): { price: number; label: string } {
  const active = brand.tiers.filter((t) => t.status === 'reference_active');
  const candidates = active.map((t) => {
    if (t.cycle === 'monthly') return { price: t.priceCny, label: `¥${t.priceCny}/月` };
    if (t.cycle === 'annual' || t.cycle === 'custom') return { price: Number((t.priceCny / 12).toFixed(2)), label: `¥${t.priceCny}/年` };
    return { price: t.priceCny, label: `¥${t.priceCny} 一次性` };
  });
  candidates.sort((a, b) => a.price - b.price);
  return candidates[0];
}
