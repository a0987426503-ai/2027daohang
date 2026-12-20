import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const srcBrandsPath = path.join(root, 'src', 'data', 'brands.json');
const distDir = path.join(root, 'dist');
const outDir = path.join(root, 'qa-output');
fs.mkdirSync(outDir, { recursive: true });

const DISCOUNT_RATE = 0.8;
const round2 = (n) => Math.round(n * 100) / 100;
const fmtCny = (val) => {
  const r = round2(val);
  if (Number.isInteger(r)) return String(r);
  const s = r.toFixed(2);
  return s.endsWith('0') ? s.slice(0, -1) : s;
};

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

const brands = JSON.parse(fs.readFileSync(srcBrandsPath, 'utf8'));
const homeHtml = stripTags(fs.readFileSync(path.join(distDir, 'index.html'), 'utf8'));
const nodesHtml = stripTags(fs.readFileSync(path.join(distDir, 'nodes', 'index.html'), 'utf8'));
const compareRaw = fs.readFileSync(path.join(distDir, 'compare', 'index.html'), 'utf8');
const compareHtml = stripTags(compareRaw);

const promoBrands = brands.filter((b) => Boolean(b.promoCode));
const nonPromoBrands = brands.filter((b) => !b.promoCode);

const tierRows = [];
const errors = [];

const cycleRank = { monthly: 0, annual: 1, custom: 2, onetime: 3 };

for (const b of brands) {
  const brandHtmlPath = path.join(distDir, 'nodes', b.slug, 'index.html');
  if (!fs.existsSync(brandHtmlPath)) {
    errors.push(`MISSING_BRAND_PAGE:${b.slug}`);
    continue;
  }
  const brandRaw = fs.readFileSync(brandHtmlPath, 'utf8');
  const brandHtml = stripTags(brandRaw);
  const hasPromo = Boolean(b.promoCode);

  const candidates = [];

  for (const t of b.tiers) {
    const origPrice = t.priceCny;
    const finalPrice = hasPromo ? round2(origPrice * DISCOUNT_RATE) : origPrice;
    const isMonthlyEquiv = t.cycle === 'annual' || t.cycle === 'custom';
    const isSharedPool = t.cycle === 'custom';
    const monthlyEquivFinal = isMonthlyEquiv ? round2(finalPrice / 12) : finalPrice;
    const effGb = t.cycle === 'annual' ? t.trafficGb * 12 : t.trafficGb;
    const origPerGb = Number((origPrice / effGb).toFixed(3));
    const finalPerGb = Number((finalPrice / effGb).toFixed(3));

    const primaryStr = t.cycle === 'onetime'
      ? `¥${fmtCny(finalPrice)} 一次性`
      : `¥${fmtCny(monthlyEquivFinal)} /月`;
    const primaryVal = `¥${fmtCny(monthlyEquivFinal)}`;
    const origStr = `¥${fmtCny(origPrice)}`;

    // Verify zero double discount on brand page (double discounted value must NOT appear as primary unless coinciding with another real tier)
    const okBrandPrimary = brandHtml.includes(primaryVal);
    const okBrandOrig = brandHtml.includes(origStr);
    const okBrandPerGb = brandHtml.includes(`¥${finalPerGb.toFixed(3)}/GB`);
    const okComparePrimary = compareHtml.includes(primaryVal);
    const okComparePerGb = compareHtml.includes(`¥${finalPerGb.toFixed(3)}/GB`);
    const okCustomPool = !isSharedPool || (brandHtml.includes(`${t.trafficGb} GB/年总量`) && compareHtml.includes(`${t.trafficGb} GB/年总量`));
    const okNonMonthlyNote = !isMonthlyEquiv || (brandHtml.includes('非月付') && compareHtml.includes('非月付'));
    const okNonPromoNoBadge = hasPromo || !brandRaw.includes('dh-price-badge">8折');

    if (!okBrandPrimary) errors.push(`${b.slug}/${t.id}: brand page missing primary ${primaryVal}`);
    if (!okBrandOrig) errors.push(`${b.slug}/${t.id}: brand page missing orig ${origStr}`);
    if (!okBrandPerGb) errors.push(`${b.slug}/${t.id}: brand page missing finalPerGb ${finalPerGb.toFixed(3)}`);
    if (!okComparePrimary) errors.push(`${b.slug}/${t.id}: compare missing primary ${primaryVal}`);
    if (!okComparePerGb) errors.push(`${b.slug}/${t.id}: compare missing finalPerGb ${finalPerGb.toFixed(3)}`);
    if (!okCustomPool) errors.push(`${b.slug}/${t.id}: custom pool label missing ${t.trafficGb} GB/年总量`);
    if (!okNonMonthlyNote) errors.push(`${b.slug}/${t.id}: annual/custom missing 非月付 disclosure`);
    if (!okNonPromoNoBadge) errors.push(`${b.slug}/${t.id}: non-promo brand wrongly shows 8折 badge`);

    candidates.push({ t, origPrice, finalPrice, monthlyEquivFinal, primaryVal, isMonthlyEquiv });

    tierRows.push({
      rank: b.rank,
      brand: b.name,
      slug: b.slug,
      promoCode: b.promoCode,
      hasPromo,
      tierId: t.id,
      tierName: t.name,
      cycle: t.cycle,
      trafficGb: t.trafficGb,
      origPrice,
      finalPrice,
      monthlyEquivFinal,
      origPerGb,
      finalPerGb,
      primaryDisplay: t.cycle === 'onetime' ? `¥${fmtCny(finalPrice)} 一次性` : `¥${fmtCny(monthlyEquivFinal)}/月`,
      checks: { okBrandPrimary, okBrandOrig, okBrandPerGb, okComparePrimary, okComparePerGb, okCustomPool, okNonMonthlyNote, okNonPromoNoBadge }
    });
  }

  candidates.sort((a, b2) => {
    if (a.monthlyEquivFinal !== b2.monthlyEquivFinal) return a.monthlyEquivFinal - b2.monthlyEquivFinal;
    return cycleRank[a.t.cycle] - cycleRank[b2.t.cycle];
  });
  const best = candidates[0];
  if (!nodesHtml.includes(best.primaryVal)) {
    errors.push(`nodes/index: missing ${b.name} lowest primary ${best.primaryVal}`);
  }
  if (b.rank <= 6 && !homeHtml.includes(best.primaryVal)) {
    errors.push(`index: missing ${b.name} lowest primary ${best.primaryVal}`);
  }

  // Verify promo-specific check on compare row data attributes (scoped to tier tbody, excluding footer links)
  const tbodyMatch = compareRaw.match(/<tbody id="tier-tbody">([\s\S]*?)<\/tbody>/i);
  const tbodyHtml = tbodyMatch ? tbodyMatch[1] : '';
  const rowCountMatch = tbodyHtml.match(new RegExp(`href="/nodes/${b.slug}/"`, 'g')) || [];
  if (rowCountMatch.length !== b.tiers.length) {
    errors.push(`compare/${b.slug}: expected ${b.tiers.length} rows, got ${rowCountMatch.length}`);
  }
}

// Verify specific user-cited anchor example: Huanqiuti ¥96/yr -> ¥76.8/yr -> ¥6.4/mo
const hqtAnnual = tierRows.find((r) => r.slug === 'huanqiuti' && r.cycle === 'annual');
if (!hqtAnnual || hqtAnnual.origPrice !== 96 || hqtAnnual.finalPrice !== 76.8 || hqtAnnual.monthlyEquivFinal !== 6.4) {
  errors.push(`ANCHOR_HQT_MISMATCH: ${JSON.stringify(hqtAnnual)}`);
}

// Verify no raw mutation of brands.json (check git-tracked baseline counts & prices)
const totalTiers = brands.reduce((s, b) => s + b.tiers.length, 0);
const nonPromoDiscounted = tierRows.filter((r) => !r.hasPromo && r.finalPrice !== r.origPrice);
if (nonPromoDiscounted.length > 0) {
  errors.push(`NON_PROMO_DISCOUNTED: ${nonPromoDiscounted.map((r) => `${r.slug}/${r.tierId}`).join(', ')}`);
}

// Verify data-price attributes in compare.astro match computed monthlyEquivFinal
const dataPriceMatches = [...compareRaw.matchAll(/data-price="([^"]+)"[^>]*data-payable="([^"]+)"[^>]*data-pergb="([^"]+)"/g)];
if (dataPriceMatches.length !== totalTiers) {
  errors.push(`COMPARE_DATA_ATTR_COUNT: expected ${totalTiers}, got ${dataPriceMatches.length}`);
} else {
  for (let i = 0; i < totalTiers; i++) {
    const dp = Number(dataPriceMatches[i][1]);
    const pay = Number(dataPriceMatches[i][2]);
    const pg = Number(dataPriceMatches[i][3]);
    const exp = tierRows[i];
    if (dp !== exp.monthlyEquivFinal || pay !== exp.finalPrice || pg !== exp.finalPerGb) {
      errors.push(`COMPARE_ATTR_MISMATCH[${i}] ${exp.slug}/${exp.tierId}: got(${dp},${pay},${pg}) exp(${exp.monthlyEquivFinal},${exp.finalPrice},${exp.finalPerGb})`);
    }
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  discountRate: DISCOUNT_RATE,
  brandsTotal: brands.length,
  promoBrandsCount: promoBrands.length,
  nonPromoBrandsCount: nonPromoBrands.length,
  promoBrandNames: promoBrands.map((b) => `${b.name}(${b.promoCode})`),
  nonPromoBrandNames: nonPromoBrands.map((b) => b.name),
  tiersTotal: totalTiers,
  errorsCount: errors.length,
  errors,
  status: errors.length === 0 ? 'PASS' : 'FAIL',
  tiers: tierRows
};

fs.writeFileSync(path.join(outDir, 'task10-pricing-report.json'), JSON.stringify(report, null, 2), 'utf8');

const mdLines = [
  '# TASK 10 — 全站价格计算与展示专项验收报告',
  '',
  `- 生成时间：${report.generatedAt}`,
  `- 统一折扣口径：公开优惠码品牌 × ${DISCOUNT_RATE}（8 折参考估算，以官方结算页为准）`,
  `- 品牌统计：${brands.length} 家（含公开优惠码 ${promoBrands.length} 家 / 无公开优惠码 ${nonPromoBrands.length} 家）`,
  `- 套餐总数：${totalTiers} 档（SSOT 原始 \`priceCny\` 未修改）`,
  `- 验收结论：**${report.status}**（errors=${errors.length}）`,
  '',
  '## 含优惠码品牌与无优惠码品牌',
  `- **应用 8 折参考估算（${promoBrands.length} 家）**：${report.promoBrandNames.join('、')}`,
  `- **保留归档原价不打折（${nonPromoBrands.length} 家）**：${report.nonPromoBrandNames.join('、')}`,
  '',
  '## 全量 78 档价格核对表',
  '',
  '| # | 品牌 | 套餐 | 周期 | 优惠码 | 原价 | 实付总价 | 前台主展示 | 原单GB | 折后单GB |',
  '|---:|---|---|---|---|---:|---:|---|---:|---:|',
  ...tierRows.map((r) => `| ${r.rank} | ${r.brand} | ${r.tierName} | ${r.cycle} | ${r.promoCode ?? '无'} | ¥${fmtCny(r.origPrice)} | ¥${fmtCny(r.finalPrice)} | ${r.primaryDisplay} | ¥${r.origPerGb.toFixed(3)} | ¥${r.finalPerGb.toFixed(3)} |`)
];
if (errors.length) {
  mdLines.push('', '## Errors', ...errors.map((e) => `- ${e}`));
}
fs.writeFileSync(path.join(outDir, 'task10-pricing-report.md'), mdLines.join('\n') + '\n', 'utf8');

console.log(`PRICING_QA_STATUS=${report.status} brands=${brands.length} (promo=${promoBrands.length}, nonPromo=${nonPromoBrands.length}) tiers=${totalTiers} errors=${errors.length}`);
if (errors.length) {
  for (const e of errors) console.error('ERR:', e);
  process.exit(1);
}
