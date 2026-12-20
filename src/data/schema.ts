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

export const PROMO_DISCOUNT_RATE = 0.8;

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function formatCny(val: number): string {
  const rounded = round2(val);
  if (Number.isInteger(rounded)) return String(rounded);
  const fixed = rounded.toFixed(2);
  return fixed.endsWith('0') ? fixed.slice(0, -1) : fixed;
}

export function computePricePerGb(tier: PlanTier, priceOverride?: number): number {
  const price = priceOverride ?? tier.priceCny;
  const effectiveGb = tier.cycle === 'annual' ? tier.trafficGb * 12 : tier.trafficGb;
  return Number((price / effectiveGb).toFixed(3));
}

export interface TierPricing {
  origPrice: number;
  hasPromo: boolean;
  promoCode: string | null;
  discountRate: number;
  finalPrice: number;
  monthlyEquivOrig: number;
  monthlyEquivFinal: number;
  origPerGb: number;
  finalPerGb: number;
  isMonthlyEquiv: boolean;
  isSharedPool: boolean;
  primaryValue: string;
  primaryUnit: string;
  primaryLabel: string;
  origLabel: string;
  payableLabel: string | null;
  cycleNote: string;
  conditionNote: string;
  sortMonthlyEquiv: number;
  sortPayable: number;
}

export function getTierPricing(tier: PlanTier, promoCode: string | null): TierPricing {
  const hasPromo = Boolean(promoCode && promoCode.trim().length > 0);
  const discountRate = hasPromo ? PROMO_DISCOUNT_RATE : 1;
  const origPrice = tier.priceCny;
  const finalPrice = hasPromo ? round2(origPrice * PROMO_DISCOUNT_RATE) : origPrice;
  const origPerGb = computePricePerGb(tier, origPrice);
  const finalPerGb = computePricePerGb(tier, finalPrice);
  const conditionNote = hasPromo
    ? `公开优惠码 ${promoCode} 按 8 折参考估算；首购限制、指定套餐范围及最终实付以官方结算页为准`
    : '暂无公开优惠码，按归档原价展示';

  if (tier.cycle === 'monthly') {
    return {
      origPrice,
      hasPromo,
      promoCode,
      discountRate,
      finalPrice,
      monthlyEquivOrig: origPrice,
      monthlyEquivFinal: finalPrice,
      origPerGb,
      finalPerGb,
      isMonthlyEquiv: false,
      isSharedPool: false,
      primaryValue: `¥${formatCny(finalPrice)}`,
      primaryUnit: '/月',
      primaryLabel: `¥${formatCny(finalPrice)}/月`,
      origLabel: hasPromo ? `原价 ¥${formatCny(origPrice)}/月` : `归档参考价 ¥${formatCny(origPrice)}/月`,
      payableLabel: hasPromo ? `优惠后实付 ¥${formatCny(finalPrice)}/月` : null,
      cycleNote: '按月支付',
      conditionNote,
      sortMonthlyEquiv: finalPrice,
      sortPayable: finalPrice
    };
  }

  if (tier.cycle === 'annual' || tier.cycle === 'custom') {
    const isSharedPool = tier.cycle === 'custom';
    const monthlyEquivOrig = round2(origPrice / 12);
    const monthlyEquivFinal = round2(finalPrice / 12);
    return {
      origPrice,
      hasPromo,
      promoCode,
      discountRate,
      finalPrice,
      monthlyEquivOrig,
      monthlyEquivFinal,
      origPerGb,
      finalPerGb,
      isMonthlyEquiv: true,
      isSharedPool,
      primaryValue: `¥${formatCny(monthlyEquivFinal)}`,
      primaryUnit: '/月',
      primaryLabel: `¥${formatCny(monthlyEquivFinal)}/月`,
      origLabel: `原价 ¥${formatCny(origPrice)}/年`,
      payableLabel: hasPromo
        ? `优惠后全年实付 ¥${formatCny(finalPrice)}`
        : `全年实付 ¥${formatCny(origPrice)}`,
      cycleNote: isSharedPool
        ? (hasPromo
          ? `按年支付 · 全年共用 ${tier.trafficGb} GB 总量（优惠月均折算，非月付）`
          : `按年支付 · 全年共用 ${tier.trafficGb} GB 总量（月均折算，非月付）`)
        : (hasPromo
          ? '按年支付（优惠月均折算，非月付）'
          : '按年支付（月均折算，非月付）'),
      conditionNote,
      sortMonthlyEquiv: monthlyEquivFinal,
      sortPayable: finalPrice
    };
  }

  return {
    origPrice,
    hasPromo,
    promoCode,
    discountRate,
    finalPrice,
    monthlyEquivOrig: origPrice,
    monthlyEquivFinal: finalPrice,
    origPerGb,
    finalPerGb,
    isMonthlyEquiv: false,
    isSharedPool: true,
    primaryValue: `¥${formatCny(finalPrice)}`,
    primaryUnit: ' 一次性',
    primaryLabel: `¥${formatCny(finalPrice)} 一次性`,
    origLabel: hasPromo ? `原价 ¥${formatCny(origPrice)}` : `归档参考价 ¥${formatCny(origPrice)}`,
    payableLabel: hasPromo ? `优惠后实付 ¥${formatCny(finalPrice)}` : null,
    cycleNote: '一次性买断 · 不按月清零',
    conditionNote,
    sortMonthlyEquiv: finalPrice,
    sortPayable: finalPrice
  };
}

export function getLowestMonthlyPrice(brand: Brand): number | null {
  const monthly = brand.tiers.filter((t) => t.status === 'reference_active' && t.cycle === 'monthly');
  if (!monthly.length) return null;
  return Math.min(...monthly.map((t) => getTierPricing(t, brand.promoCode).finalPrice));
}

export function getLowestOverallPrice(brand: Brand): number {
  const active = brand.tiers.filter((t) => t.status === 'reference_active');
  return Math.min(...active.map((t) => getTierPricing(t, brand.promoCode).finalPrice));
}

export function getLowestMonthlyEquivalent(brand: Brand): {
  price: number;
  label: string;
  tier: PlanTier;
  pricing: TierPricing;
} {
  const active = brand.tiers.filter((t) => t.status === 'reference_active');
  const cycleRank: Record<PlanTier['cycle'], number> = {
    monthly: 0,
    annual: 1,
    custom: 2,
    onetime: 3
  };
  const candidates = active.map((tier) => {
    const pricing = getTierPricing(tier, brand.promoCode);
    return {
      price: pricing.sortMonthlyEquiv,
      label: pricing.primaryLabel,
      tier,
      pricing
    };
  });
  candidates.sort((a, b) => {
    if (a.price !== b.price) return a.price - b.price;
    return cycleRank[a.tier.cycle] - cycleRank[b.tier.cycle];
  });
  return candidates[0];
}
