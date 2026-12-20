import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dataDir = path.join(root, 'src', 'data');
const planDir = path.join(root, 'planning');
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(planDir, { recursive: true });

// Deterministic seeded shuffle (unique to 2027daohang.homes)
function seededShuffle(arr, seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    h ^= h << 13; h >>>= 0;
    h ^= h >>> 17; h >>>= 0;
    h ^= h << 5; h >>>= 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const MID_GROUP = [
  { slug: 'shenxingjiasu', name: '神行加速' },
  { slug: 'liulianyun', name: '榴莲云' },
  { slug: 'shandianshu', name: '闪电鼠' }
];
const TAIL_GROUP = [
  { slug: 'guangnianti', name: '光年梯' },
  { slug: 'tiziyun', name: '梯子云' },
  { slug: 'kexinyun', name: '可信云' },
  { slug: 'langwang', name: '浪网' },
  { slug: 'muguangjiasu', name: '暮光加速' },
  { slug: 'kuaili', name: '快狸' },
  { slug: 'bianyuanjiedian', name: '边缘节点' },
  { slug: 'feiv', name: '飞V' },
  { slug: 'sujie', name: '速界' },
  { slug: 'yinxingren', name: '隐形人' },
  { slug: 'lingdongyun', name: '灵动云' }
];

const midOrder = seededShuffle(MID_GROUP, '2027daohang.homes-mid-v1');
const tailOrder = seededShuffle(TAIL_GROUP, '2027daohang.homes-tail-v1');

const rankingOrder = [
  { rank: 1, slug: 'huanqiuti', name: '环球梯', rule: 'fixed_rank_1' },
  { rank: 2, slug: 'dalaoyun', name: '大佬云', rule: 'fixed_rank_2' },
  { rank: 3, slug: 'yunjixiexian', name: '云界线', rule: 'fixed_rank_3' },
  ...midOrder.map((b, idx) => ({ rank: 4 + idx, slug: b.slug, name: b.name, rule: 'persisted_random_4_to_6' })),
  { rank: 7, slug: 'shanyue', name: '闪跃', rule: 'fixed_rank_7' },
  { rank: 8, slug: 'jilianyun', name: '极连云', rule: 'fixed_rank_8' },
  { rank: 9, slug: 'guangsuyun', name: '光速云', rule: 'fixed_rank_9' },
  ...tailOrder.map((b, idx) => ({ rank: 10 + idx, slug: b.slug, name: b.name, rule: 'persisted_random_10_to_20' }))
];

const rankBySlug = Object.fromEntries(rankingOrder.map((r) => [r.slug, r]));

fs.writeFileSync(
  path.join(dataDir, 'rankings.lock.json'),
  JSON.stringify({
    site: 'https://2027daohang.homes',
    seed: '2027daohang.homes-v1',
    generatedAt: '2026-12-20',
    policy: '固定名次（#1/#2/#3/#7/#8/#9）与持久化随机区间（#4-#6、#10-#20）一经锁定全站统一读取，不代表独立客观测速排名。',
    order: rankingOrder
  }, null, 2),
  'utf8'
);

const HQT_TIERS = [
  { id: 'hqt-student', name: '环球学生套餐', cycle: 'annual', priceCny: 96, trafficGb: 60, resetRule: '年付（按月重置 60GB，全年合计 720GB，折合 ¥8.00/月）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
  { id: 'hqt-light', name: '环球轻享', cycle: 'monthly', priceCny: 19, trafficGb: 110, resetRule: '月付（按月重置 110GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
  { id: 'hqt-travel', name: '环球畅游', cycle: 'monthly', priceCny: 39, trafficGb: 280, resetRule: '月付（按月重置 280GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
  { id: 'hqt-plus', name: '环球进阶', cycle: 'monthly', priceCny: 52, trafficGb: 420, resetRule: '月付（按月重置 420GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
  { id: 'hqt-pro', name: '环球尊享', cycle: 'monthly', priceCny: 69, trafficGb: 600, resetRule: '月付（按月重置 600GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
  { id: 'hqt-geek', name: '环球极客', cycle: 'monthly', priceCny: 128, trafficGb: 1200, resetRule: '月付（按月重置 1200GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
  { id: 'hqt-backup', name: '环球备用包', cycle: 'onetime', priceCny: 39, trafficGb: 30, resetRule: '一次性不限时（不按月清零）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
  { id: 'hqt-go', name: '环球随行包', cycle: 'onetime', priceCny: 99, trafficGb: 80, resetRule: '一次性不限时（不按月清零）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
  { id: 'hqt-flex', name: '环球灵活包', cycle: 'onetime', priceCny: 299, trafficGb: 400, resetRule: '一次性不限时（不按月清零）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
  { id: 'hqt-mega', name: '环球海量包', cycle: 'onetime', priceCny: 688, trafficGb: 1000, resetRule: '一次性不限时（不按月清零）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
];

fs.writeFileSync(
  path.join(dataDir, 'huanqiuti-ssot.json'),
  JSON.stringify({
    slug: 'huanqiuti',
    name: '环球梯',
    rank: 1,
    affiliateUrl: 'https://123pps01.huanqiutiaff.com/#/?code=j5VBUvw0',
    inviteCode: 'j5VBUvw0',
    promoCode: 'HQ66',
    officialUrl: null,
    bannedCancelledPlanNote: '原停售低价档位已永久退出，不得进入现售统计与前台页面。',
    lastUpdated: '2026-12-20',
    tierCount: HQT_TIERS.length,
    lowestMonthlyPriceCny: 19,
    tiers: HQT_TIERS
  }, null, 2),
  'utf8'
);

const RAW_BRANDS = [
  {
    slug: 'huanqiuti', name: '环球梯', officialUrl: null,
    affiliateUrl: 'https://123pps01.huanqiutiaff.com/#/?code=j5VBUvw0',
    inviteCode: 'j5VBUvw0', promoCode: 'HQ66',
    lineType: 'IEPL 物理专线', protocols: ['VLESS'],
    summary: '档位覆盖从学生年付、日常月付到大容量一次性不限时包共十档，结构较为完整，便于根据流量习惯在按月重置与总量池之间切换。',
    bestFor: ['需要同时兼顾主力月付与不限时备用包', '重视多档位梯度与优惠码公开信息', '使用支持 VLESS 协议的常见客户端'],
    caveats: '实际可购价格、节点列表与售后规则以服务商结账页面为准；本站未公开其独立晚高峰测速数据。',
    tiers: HQT_TIERS
  },
  {
    slug: 'dalaoyun', name: '大佬云', officialUrl: null,
    affiliateUrl: 'https://ppsvip01.dalaoyunaff.com/#/?code=Iz1GlCVa',
    inviteCode: 'Iz1GlCVa', promoCode: 'dly88',
    lineType: 'IEPL / IPLC 专线', protocols: ['VLESS'],
    summary: '归档参考含七档套餐，同时覆盖年付活动包、四档阶梯月付与两档一次性买断包，适合月度用量在 100GB 至 600GB 之间的用户比较。',
    bestFor: ['月度流量处于中高区间且偏好阶梯选择', '希望搭配同品牌一次性不清零包', '使用支持 VLESS 的跨平台软件'],
    caveats: '优惠码适用范围与实时活动以官方结算页为准；晚高峰吞吐与延迟尚未在本站进行实测。',
    tiers: [
      { id: 'dly-annual', name: '年付活动包 60GB/月', cycle: 'annual', priceCny: 96, trafficGb: 60, resetRule: '按年续费 · 每月重计 60GB（全年 720GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'dly-m1', name: '月付 100GB', cycle: 'monthly', priceCny: 19.99, trafficGb: 100, resetRule: '按月续费 · 每月重计 100GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'dly-m2', name: '进阶 150GB', cycle: 'monthly', priceCny: 25, trafficGb: 150, resetRule: '按月续费 · 每月重计 150GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'dly-m3', name: '凌云·基础版 300GB', cycle: 'monthly', priceCny: 43, trafficGb: 300, resetRule: '按月续费 · 每月重计 300GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'dly-m4', name: '御云·高级版 600GB', cycle: 'monthly', priceCny: 73, trafficGb: 600, resetRule: '按月续费 · 每月重计 600GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'dly-o1', name: '闲云·随心包 78GB', cycle: 'onetime', priceCny: 99, trafficGb: 78, resetRule: '一次性买断 · 不清零', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'dly-o2', name: '悠云·长享包 160GB', cycle: 'onetime', priceCny: 199, trafficGb: 160, resetRule: '一次性买断 · 不清零', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'yunjixiexian', name: '云界线', officialUrl: null,
    affiliateUrl: 'https://pps12.yunjiexianaff.com/#/?code=6Y9vSMcc',
    inviteCode: '6Y9vSMcc', promoCode: 'yjx888',
    lineType: 'IEPL 专线', protocols: ['VLESS'],
    summary: '归档方案精简清晰，主打 150GB 月付和每月 60GB 的年付特惠两档，减少繁琐档位对比，适合日常需求明确的中轻度读者。',
    bestFor: ['不需要大量复杂档位的简洁选型', '月均流量约 60GB–150GB', '希望优先核对单月或年付基础支出'],
    caveats: '目前归档资料未列示一次性不限时流量包；实际节点分布与解锁表现未公开实测。',
    tiers: [
      { id: 'yjx-m1', name: '月付 150GB', cycle: 'monthly', priceCny: 22, trafficGb: 150, resetRule: '按月续费 · 每月重计 150GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'yjx-a1', name: '年付特惠 60GB/月', cycle: 'annual', priceCny: 96, trafficGb: 60, resetRule: '按年续费 · 每月重计 60GB（全年 720GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'liulianyun', name: '榴莲云', officialUrl: null,
    affiliateUrl: 'https://pps123.liulianyunaff.com/#/?code=MsZP3u7G',
    inviteCode: 'MsZP3u7G', promoCode: 'll88',
    lineType: 'IEPL / IPLC 专线', protocols: ['VLESS'],
    summary: '提供五档参考套餐，从年付特惠 60GB/月起步，月付跨度涵盖 140GB 至 750GB，梯度平滑，便于按月度消耗逐级调整。',
    bestFor: ['需要 260GB 以上较大月付流量', '偏好按月弹性升档的用户', '留意公开优惠码 ll88 的适用条件'],
    caveats: '归档参考表暂不含一次性买断包；实际可用地区与峰值带宽请以官方说明为准。',
    tiers: [
      { id: 'lly-a1', name: '榴莲包·年付特惠版 60GB/月', cycle: 'annual', priceCny: 96, trafficGb: 60, resetRule: '按年续费 · 每月重计 60GB（全年 720GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'lly-m1', name: '轻享包 140GB', cycle: 'monthly', priceCny: 24, trafficGb: 140, resetRule: '按月续费 · 每月重计 140GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'lly-m2', name: '畅享包 260GB', cycle: 'monthly', priceCny: 40, trafficGb: 260, resetRule: '按月续费 · 每月重计 260GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'lly-m3', name: '尊享包 420GB', cycle: 'monthly', priceCny: 60, trafficGb: 420, resetRule: '按月续费 · 每月重计 420GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'lly-m4', name: '榴莲王 750GB', cycle: 'monthly', priceCny: 100, trafficGb: 750, resetRule: '按月续费 · 每月重计 750GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'shandianshu', name: '闪电鼠', officialUrl: null,
    affiliateUrl: 'https://ppsvip01.shandianshuaff.com/#/?code=iDcKeUkn',
    inviteCode: 'iDcKeUkn', promoCode: 'sds88',
    lineType: 'IEPL / IPLC 专线', protocols: ['VLESS'],
    summary: '归档含一档年付与三档月付（120GB/250GB/500GB），结构紧凑，账面档位间隔清晰，适合先从低档月付试水再按需升级。',
    bestFor: ['预算在 ¥22–¥70 月付区间', '偏好紧凑清晰的三档月付设计', '使用 VLESS 兼容客户端'],
    caveats: '归档不含不限时流量包；优惠码 sds88 及套餐状态以服务商结算页为准，未附实测数据。',
    tiers: [
      { id: 'sds-a1', name: '限时钜惠小包 60GB/月', cycle: 'annual', priceCny: 96, trafficGb: 60, resetRule: '按年续费 · 每月重计 60GB（全年 720GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'sds-m1', name: '闪电鼠·轻快版 120GB', cycle: 'monthly', priceCny: 22, trafficGb: 120, resetRule: '按月续费 · 每月重计 120GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'sds-m2', name: '闪电鼠·疾速版 250GB', cycle: 'monthly', priceCny: 40, trafficGb: 250, resetRule: '按月续费 · 每月重计 250GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'sds-m3', name: '闪电鼠·雷霆版 500GB', cycle: 'monthly', priceCny: 70, trafficGb: 500, resetRule: '按月续费 · 每月重计 500GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'shenxingjiasu', name: '神行加速', officialUrl: null,
    affiliateUrl: 'https://pps123.shenxingaff.com/#/?code=6tQ7zHUc',
    inviteCode: '6tQ7zHUc', promoCode: 'sx0077',
    lineType: 'IEPL / IPLC 专线', protocols: ['VLESS'],
    summary: '归档方案涵盖年付特惠包及 120GB、260GB、520GB 三档月付，面向常规与高频两类月度需求，优惠码为 sx0077。',
    bestFor: ['需要 260GB 或 520GB 档位月度配额', '希望先做账面单 GB 横向比较', '配合支持 VLESS 的常规桌面/移动客户端'],
    caveats: '目前无一次性流量包归档记录；实测延迟、流媒体解锁与退款细节均未检测或未公开。',
    tiers: [
      { id: 'sx-a1', name: '神行·年付特惠版 60GB/月', cycle: 'annual', priceCny: 96, trafficGb: 60, resetRule: '按年续费 · 每月重计 60GB（全年 720GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'sx-m1', name: '神行·尝鲜包 120GB', cycle: 'monthly', priceCny: 23, trafficGb: 120, resetRule: '按月续费 · 每月重计 120GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'sx-m2', name: '神行·基础包 260GB', cycle: 'monthly', priceCny: 40, trafficGb: 260, resetRule: '按月续费 · 每月重计 260GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'sx-m3', name: '神行·尊享包 520GB', cycle: 'monthly', priceCny: 72, trafficGb: 520, resetRule: '按月续费 · 每月重计 520GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'shanyue', name: '闪跃', officialUrl: null,
    affiliateUrl: 'https://pps123.flashleapaff.com/#/?code=bXTk7wDp',
    inviteCode: 'bXTk7wDp', promoCode: 'shanyue',
    lineType: 'IEPL 专线', protocols: ['VLESS'],
    summary: '档位形式较丰富（六档），除常规月付与年付 60GB/月外，还提供极轻量 5GB 月付试水包与全年共用 1TB 总量包。',
    bestFor: ['需要极低预算月度连通测试（5GB）', '希望全年自由分配 1TB 弹性流量', '月度波动大的办公或研究用户'],
    caveats: '请注意 1TB 档位为全年总量池而非每月 1TB；具体倍率与测速成绩未在本站验证。',
    tiers: [
      { id: 'sy-mini', name: '微光 Mini 5GB', cycle: 'monthly', priceCny: 8, trafficGb: 5, resetRule: '按月续费 · 每月重计 5GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'sy-m1', name: '闪动 Flicker 150GB', cycle: 'monthly', priceCny: 24, trafficGb: 150, resetRule: '按月续费 · 每月重计 150GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'sy-m2', name: '飞跃 Leap 300GB', cycle: 'monthly', priceCny: 44, trafficGb: 300, resetRule: '按月续费 · 每月重计 300GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'sy-m3', name: '瞬移 Teleport 600GB', cycle: 'monthly', priceCny: 84, trafficGb: 600, resetRule: '按月续费 · 每月重计 600GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'sy-c1', name: '跃迁 Warp 1TB（全年总量）', cycle: 'custom', priceCny: 134, trafficGb: 1024, resetRule: '年付 · 全年共用 1024GB 弹性总量', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'sy-a1', name: '闪跃年付版 60GB/月', cycle: 'annual', priceCny: 96, trafficGb: 60, resetRule: '按年续费 · 每月重计 60GB（全年 720GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'jilianyun', name: '极连云', officialUrl: null,
    affiliateUrl: 'https://vipmjj01.jlyvipaff.com/#/?code=jwCMOvQO',
    inviteCode: 'jwCMOvQO', promoCode: 'JLY888',
    lineType: 'IPLC / IEPL 专线', protocols: ['Trojan', 'VLESS'],
    summary: '采用 Trojan 与 VLESS 双协议口径，归档聚焦三档低门槛月付（¥9.9/60GB、¥18/100GB、¥30.5/200GB），适合不想一次性年付的轻中度读者。',
    bestFor: ['偏向按月低门槛控制支出', '需要同时备选 Trojan 与 VLESS 协议', '预算在 ¥10–¥31 月付范围'],
    caveats: '已更新为 2026-12-20 最新直链；归档未包含年付与一次性包，真实体验未在本站实测。',
    tiers: [
      { id: 'jly-m1', name: '轻量月付 60GB', cycle: 'monthly', priceCny: 9.9, trafficGb: 60, resetRule: '按月续费 · 每月重计 60GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'jly-m2', name: '标准月付 100GB', cycle: 'monthly', priceCny: 18, trafficGb: 100, resetRule: '按月续费 · 每月重计 100GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'jly-m3', name: '进阶 200GB', cycle: 'monthly', priceCny: 30.5, trafficGb: 200, resetRule: '按月续费 · 每月重计 200GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'guangsuyun', name: '光速云', officialUrl: 'https://gscloud.icu/',
    affiliateUrl: 'https://qscvd.guangzssytt.buzz/#/?code=E0h6nk90',
    inviteCode: 'E0h6nk90', promoCode: 'AMM',
    lineType: 'IEPL / IPLC 专线', protocols: ['VLESS'],
    summary: '现役二十家中归档明确记录有独立无参主域（gscloud.icu）的品牌之一，三档参考套餐涵盖 100GB/200GB 月付及年付特惠 60GB/月。',
    bestFor: ['看重独立官网地址与推广直链明确区分', '月均用量在 60GB–200GB', '使用常见 VLESS 客户端'],
    caveats: '官网与推广直链已在数据中分字段保留；结账折扣码 AMM 适用规则请以结算页显示为准。',
    tiers: [
      { id: 'gsy-m1', name: '入门月付 100GB', cycle: 'monthly', priceCny: 18, trafficGb: 100, resetRule: '按月续费 · 每月重计 100GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'gsy-m2', name: '进阶月付 200GB', cycle: 'monthly', priceCny: 28, trafficGb: 200, resetRule: '按月续费 · 每月重计 200GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'gsy-a1', name: '年付特惠 60GB/月', cycle: 'annual', priceCny: 96, trafficGb: 60, resetRule: '按年续费 · 每月重计 60GB（全年 720GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'guangnianti', name: '光年梯', officialUrl: null,
    affiliateUrl: 'https://gnt001.gntvipaff.cc/#/?code=bB9oEFva',
    inviteCode: 'bB9oEFva', promoCode: 'GNT80',
    lineType: 'IEPL 专线', protocols: ['VLESS'],
    summary: '归档含三档入门至进阶方案：110GB/220GB 两档月付以及每月 50GB 的低价年付档位，适合日常阅读与轻度办公场景。',
    bestFor: ['月均需求在 50GB–220GB 之间', '关注低价入门月付折算单价', '使用 VLESS 支持客户端'],
    caveats: '已更新为 2026-12-20 最新推广直链；优惠码 GNT80 适用条件以官方结算页为准。',
    tiers: [
      { id: 'gnt-m1', name: '入门月付 110GB', cycle: 'monthly', priceCny: 18, trafficGb: 110, resetRule: '按月续费 · 每月重计 110GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'gnt-m2', name: '晋级 220GB', cycle: 'monthly', priceCny: 34, trafficGb: 220, resetRule: '按月续费 · 每月重计 220GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'gnt-a1', name: '年付 50GB/月', cycle: 'annual', priceCny: 89, trafficGb: 50, resetRule: '按年续费 · 每月重计 50GB（全年 600GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'tiziyun', name: '梯子云', officialUrl: null,
    affiliateUrl: 'https://hbgfko.ladderttt.sbs/#/?code=Sp0UiVhB',
    inviteCode: 'Sp0UiVhB', promoCode: null,
    lineType: 'IEPL / IPLC 专线', protocols: ['VLESS'],
    summary: '四种计费结构齐全：两档月付、一档年付保活与一档 120GB 一次性不限时流量包，便于按不同使用周期灵活搭配。',
    bestFor: ['同时考虑月付主力与不限时备用', '需要 125GB–350GB 常规流量', '不依赖额外优惠码的直观比价'],
    caveats: '暂无公开优惠码；未进行本站独立晚高峰实测，节点细节以服务商页面为准。',
    tiers: [
      { id: 'tzy-m1', name: '月付 125GB', cycle: 'monthly', priceCny: 25, trafficGb: 125, resetRule: '按月续费 · 每月重计 125GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'tzy-m2', name: '中阶 350GB', cycle: 'monthly', priceCny: 60, trafficGb: 350, resetRule: '按月续费 · 每月重计 350GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'tzy-a1', name: '年付保活 60GB/月', cycle: 'annual', priceCny: 89, trafficGb: 60, resetRule: '按年续费 · 每月重计 60GB（全年 720GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'tzy-o1', name: '一次性不限时流量包 120GB', cycle: 'onetime', priceCny: 169, trafficGb: 120, resetRule: '一次性买断 · 不清零', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'kexinyun', name: '可信云', officialUrl: null,
    affiliateUrl: 'https://everett7623.kosingaff.com/#/?code=sFKkfEYs',
    inviteCode: 'sFKkfEYs', promoCode: 'kxy80',
    lineType: 'IPLC / IEPL 专线', protocols: ['VLESS'],
    summary: '归档保持精简双档位：基础月付 150GB 与年费 60GB/月，公开优惠码为 kxy80，适合需要快速决策的读者。',
    bestFor: ['偏向简洁透明的两档选择', '月均流量约 60GB–150GB', '使用 VLESS 协议客户端'],
    caveats: '暂无大流量高阶档位与一次性买断包归档；优惠码规则与实测性能未验证。',
    tiers: [
      { id: 'kxy-m1', name: '基础版 150GB', cycle: 'monthly', priceCny: 25, trafficGb: 150, resetRule: '按月续费 · 每月重计 150GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'kxy-a1', name: '年费礼包 60GB/月', cycle: 'annual', priceCny: 96, trafficGb: 60, resetRule: '按年续费 · 每月重计 60GB（全年 720GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'langwang', name: '浪网', officialUrl: null,
    affiliateUrl: 'https://nasitj.wavenetttt.sbs/#/?code=eX0eW9FH',
    inviteCode: 'eX0eW9FH', promoCode: null,
    lineType: 'BGP 多线 / 专线出口', protocols: ['VLESS', 'Trojan'],
    summary: '支持 VLESS 与 Trojan 双协议口径，归档含四档：两档月付（150GB/400GB）、年付 80GB/月及 180GB 一次性不限时流量包。',
    bestFor: ['希望在 BGP 多线架构下兼容双协议', '需要 80GB/月年付或 180GB 备用包', '重视不同周期之间的横向对比'],
    caveats: '暂无公开优惠码；BGP 入口与专线落地分布、峰值速度未在本站独立测试。',
    tiers: [
      { id: 'lw-m1', name: '月付 150GB', cycle: 'monthly', priceCny: 30, trafficGb: 150, resetRule: '按月续费 · 每月重计 150GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'lw-m2', name: '进阶 400GB', cycle: 'monthly', priceCny: 70, trafficGb: 400, resetRule: '按月续费 · 每月重计 400GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'lw-a1', name: '年付标准 80GB/月', cycle: 'annual', priceCny: 119, trafficGb: 80, resetRule: '按年续费 · 每月重计 80GB（全年 960GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'lw-o1', name: '一次性不限时流量包 180GB', cycle: 'onetime', priceCny: 239, trafficGb: 180, resetRule: '一次性买断 · 不清零', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'muguangjiasu', name: '暮光加速', officialUrl: null,
    affiliateUrl: 'https://wfsdaz.twilightttt.sbs/#/?code=JSEqkYiV',
    inviteCode: 'JSEqkYiV', promoCode: null,
    lineType: 'IPLC / BGP 专线', protocols: ['VLESS'],
    summary: '归档含四档套餐：120GB/300GB 月付、全年共用 70GB 轻量年付总量包以及 150GB 一次性不限时包，兼顾轻量保活与常规办公。',
    bestFor: ['偶尔查阅资料需轻量全年总量包', '常规月付 120GB–300GB 场景', '希望同时对比不限时买断方案'],
    caveats: '暂无公开优惠码；请注意“年付轻量 70GB/年”为全年总量而非每月 70GB。',
    tiers: [
      { id: 'mg-m1', name: '月付 120GB', cycle: 'monthly', priceCny: 20, trafficGb: 120, resetRule: '按月续费 · 每月重计 120GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'mg-m2', name: '标准 300GB', cycle: 'monthly', priceCny: 40, trafficGb: 300, resetRule: '按月续费 · 每月重计 300GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'mg-c1', name: '年付轻量 70GB/年（全年总量）', cycle: 'custom', priceCny: 109, trafficGb: 70, resetRule: '年付 · 全年共用 70GB 弹性总量', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'mg-o1', name: '一次性不限时流量包 150GB', cycle: 'onetime', priceCny: 219, trafficGb: 150, resetRule: '一次性买断 · 不清零', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'kuaili', name: '快狸', officialUrl: null,
    affiliateUrl: 'https://fanxiaobin.kuailiaff.com/#/?code=e0cAmK7F',
    inviteCode: 'e0cAmK7F', promoCode: 'kl888',
    lineType: 'IPLC / 专线', protocols: ['VLESS'],
    summary: '当前归档仅收录一档年付方案（¥120，每月 30–50GB，本站统一按下限 30GB 保守折算），优惠码为 kl888。',
    bestFor: ['仅需极轻度长期年付保活', '不介意先按保守下限评估单价', '使用 VLESS 协议客户端'],
    caveats: '归档无月付试用档位与一次性流量包，建议下单前先在服务商官网确认实际月度额度规则。',
    tiers: [
      { id: 'kl-a1', name: '年付 30~50GB/月', cycle: 'annual', priceCny: 120, trafficGb: 30, resetRule: '按年续费 · 每月重计 30–50GB（按 30GB 下限折算）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'bianyuanjiedian', name: '边缘节点', officialUrl: null,
    affiliateUrl: 'https://wep.edgenovaaff.com/#/?code=mLLL6h6F',
    inviteCode: 'mLLL6h6F', promoCode: 'xk808',
    lineType: 'IPLC / VLESS 专线', protocols: ['VLESS'],
    summary: '归档提供两档简洁方案：标准月付 120GB（¥22）与年付 45GB/月（¥98），公开优惠码为 xk808。',
    bestFor: ['月均用量不超过 120GB 的轻中度用户', '倾向先通过低额月付检验体验', '支持 VLESS 协议的常见设备'],
    caveats: '暂无大流量高阶月付与不限时包记录；实际线路与速度表现未在本站检测。',
    tiers: [
      { id: 'by-m1', name: '标准 120GB', cycle: 'monthly', priceCny: 22, trafficGb: 120, resetRule: '按月续费 · 每月重计 120GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'by-a1', name: '年付 45GB/月', cycle: 'annual', priceCny: 98, trafficGb: 45, resetRule: '按年续费 · 每月重计 45GB（全年 540GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'feiv', name: '飞V', officialUrl: null,
    affiliateUrl: 'https://5qf0zkp6ut.flyvttt.sbs/#/?code=gpjPGyNB',
    inviteCode: 'gpjPGyNB', promoCode: null,
    lineType: 'IEPL / BGP 专线', protocols: ['VLESS'],
    summary: '归档侧重中高阶月付（150GB、380GB、800GB）并配套一档 130GB 一次性不限时流量包，适合月度流量跨度大的读者对比。',
    bestFor: ['需要 380GB 或 800GB 大流量月付', '需要搭配不限时流量包作为应急备用', '偏好清晰无折扣依赖的标价比较'],
    caveats: '暂无公开优惠码及年付活动包；实际晚高峰带宽与地区可用性未检测。',
    tiers: [
      { id: 'fv-m1', name: '月付 150GB', cycle: 'monthly', priceCny: 25, trafficGb: 150, resetRule: '按月续费 · 每月重计 150GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'fv-m2', name: '进阶 380GB', cycle: 'monthly', priceCny: 50, trafficGb: 380, resetRule: '按月续费 · 每月重计 380GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'fv-m3', name: '高端 800GB', cycle: 'monthly', priceCny: 110, trafficGb: 800, resetRule: '按月续费 · 每月重计 800GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'fv-o1', name: '一次性不限时流量包 130GB', cycle: 'onetime', priceCny: 189, trafficGb: 130, resetRule: '一次性买断 · 不清零', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'sujie', name: '速界', officialUrl: null,
    affiliateUrl: 'https://pygllc.speedworldaff.cc/#/?code=kcoensXG',
    inviteCode: 'kcoensXG', promoCode: 'sujie888',
    lineType: 'IEPL / IPLC 专线', protocols: ['VLESS'],
    summary: '两档精简配置：极速版 150GB 月付（¥25）与年付 70GB/月（¥90），折算单价清晰，公开优惠码为 sujie888。',
    bestFor: ['寻找全年 840GB 档位的低价年付比价', '偏好两档极简结构的读者', '常规 VLESS 客户端用户'],
    caveats: '暂无大流量档与一次性流量包归档；实际服务条款与延迟表现请以官方信息为准。',
    tiers: [
      { id: 'sj-m1', name: '极速版 150GB', cycle: 'monthly', priceCny: 25, trafficGb: 150, resetRule: '按月续费 · 每月重计 150GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'sj-a1', name: '年付 70GB/月', cycle: 'annual', priceCny: 90, trafficGb: 70, resetRule: '按年续费 · 每月重计 70GB（全年 840GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'yinxingren', name: '隐形人', officialUrl: null,
    affiliateUrl: 'https://rfadteb.invisibleattt.sbs/#/?code=eoNgb3g7',
    inviteCode: 'eoNgb3g7', promoCode: null,
    lineType: 'IEPL / IPLC 专线', protocols: ['VLESS'],
    summary: '四档涵盖 144GB/360GB 月付、年付轻量 80GB/月与 160GB 一次性不限时流量包，覆盖日常、高频和备用三种形态。',
    bestFor: ['月均流量在 80GB–360GB 区间', '希望比较同品牌年付和买断包差异', '常规 VLESS 多平台使用'],
    caveats: '暂无公开优惠码；未进行本站晚高峰实测，退款与日志策略未公开核验。',
    tiers: [
      { id: 'yxr-m1', name: '月付 144GB', cycle: 'monthly', priceCny: 24, trafficGb: 144, resetRule: '按月续费 · 每月重计 144GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'yxr-m2', name: '黄金 360GB', cycle: 'monthly', priceCny: 48, trafficGb: 360, resetRule: '按月续费 · 每月重计 360GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'yxr-a1', name: '年付轻量 80GB/月', cycle: 'annual', priceCny: 109, trafficGb: 80, resetRule: '按年续费 · 每月重计 80GB（全年 960GB）', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'yxr-o1', name: '一次性不限时流量包 160GB', cycle: 'onetime', priceCny: 229, trafficGb: 160, resetRule: '一次性买断 · 不清零', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  },
  {
    slug: 'lingdongyun', name: '灵动云', officialUrl: null,
    affiliateUrl: 'https://eascaa.lingdongyunttt.homes/#/?code=RpGCuoDH',
    inviteCode: 'RpGCuoDH', promoCode: null,
    lineType: 'IEPL / IPLC 专线', protocols: ['VLESS', 'Trojan'],
    summary: '支持 VLESS 与 Trojan 双协议口径，归档含 100GB/300GB 月付、全年共用 70GB 总量包及 150GB 一次性不限时流量包。',
    bestFor: ['需要双协议兼容选项', '希望兼顾低频年付总量包与常规月付', '按总量池进行应急备用规划'],
    caveats: '暂无公开优惠码；请注意年付 70GB 档位为全年共用总量而非按月重置。',
    tiers: [
      { id: 'ldy-m1', name: '月付 100GB', cycle: 'monthly', priceCny: 20, trafficGb: 100, resetRule: '按月续费 · 每月重计 100GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'ldy-m2', name: '进阶 300GB', cycle: 'monthly', priceCny: 50, trafficGb: 300, resetRule: '按月续费 · 每月重计 300GB', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'ldy-c1', name: '年付 70GB/年（全年总量）', cycle: 'custom', priceCny: 99, trafficGb: 70, resetRule: '年付 · 全年共用 70GB 弹性总量', status: 'reference_active', sourceNote: '2026-12 归档参考口径' },
      { id: 'ldy-o1', name: '一次性不限时流量包 150GB', cycle: 'onetime', priceCny: 199, trafficGb: 150, resetRule: '一次性买断 · 不清零', status: 'reference_active', sourceNote: '2026-12 归档参考口径' }
    ]
  }
];

const brands = RAW_BRANDS.map((b) => {
  const lock = rankBySlug[b.slug];
  if (!lock) throw new Error('Missing lock for ' + b.slug);
  return {
    rank: lock.rank,
    slug: b.slug,
    name: b.name,
    rankRule: lock.rule,
    officialUrl: b.officialUrl,
    affiliateUrl: b.affiliateUrl,
    inviteCode: b.inviteCode,
    promoCode: b.promoCode,
    lineType: b.lineType,
    protocols: b.protocols,
    summary: b.summary,
    bestFor: b.bestFor,
    caveats: b.caveats,
    verifiedScope: '2026-12 归档参考口径（未附本站独立晚高峰测速）',
    lastUpdated: '2026-12-20',
    tiers: b.tiers
  };
}).sort((a, b) => a.rank - b.rank);

const totalTiers = brands.reduce((acc, b) => acc + b.tiers.length, 0);
if (brands.length !== 20 || totalTiers !== 78) {
  throw new Error(`SSOT mismatch: brands=${brands.length}, tiers=${totalTiers}`);
}

fs.writeFileSync(path.join(dataDir, 'brands.json'), JSON.stringify(brands, null, 2), 'utf8');

// Build 200 unique brand-faq records (20 brands x 10 each) with >= 55 Chinese chars per answer
function cnLen(s) { return (s.match(/[\u4e00-\u9fff]/g) || []).length; }
const brandFaqs = brands.map((b) => {
  const monthly = b.tiers.filter((t) => t.cycle === 'monthly').sort((x, y) => x.priceCny - y.priceCny);
  const annual = b.tiers.filter((t) => t.cycle === 'annual');
  const onetime = b.tiers.filter((t) => t.cycle === 'onetime');
  const custom = b.tiers.filter((t) => t.cycle === 'custom');
  const minTier = [...b.tiers].sort((x, y) => x.priceCny - y.priceCny)[0];
  const maxTier = [...b.tiers].sort((x, y) => y.priceCny - x.priceCny)[0];
  const promoDesc = b.promoCode
    ? `当前归档资料记录的公开优惠码为 ${b.promoCode}，使用时需留意是否仅限新注册账户、特定周期档位以及大小写要求。结账前请以服务商页面实时折扣校验结果为准，避免误填空格导致优惠失效。`
    : `当前归档资料中${b.name}暂无公开优惠码记录，本站遵循真实披露原则保持留空，不会虚构通用折扣码。读者可直接参考其各档归档参考价格做横向测算，若官方临时推出活动请以结算页面显示为准。`;
  const monthlyDesc = monthly.length
    ? `按归档参考口径，${b.name}提供 ${monthly.length} 档月付方案，其中入门月付为 ${monthly[0].name}（参考价 ¥${monthly[0].priceCny}，配额 ${monthly[0].trafficGb}GB）。首次接触该品牌的读者通常优先从最低月付档位开始验证网络环境，确认合适后再决定是否升档。`
    : `当前归档资料中${b.name}暂未收录按月计费的月付档位，现存参考方案为 ${minTier.name}（¥${minTier.priceCny}）。在无法通过低额月付试水的情况下，下单前更建议认真核对官方服务条款、流量重置周期与设备兼容要求。`;
  const annualDesc = annual.length
    ? `归档表显示${b.name}设有 ${annual.length} 档按月重置年付方案，例如 ${annual[0].name}（参考年付 ¥${annual[0].priceCny}，每月 ${annual[0].trafficGb}GB，折算全年 ${annual[0].trafficGb * 12}GB）。选购前请注意按年预付的资金周期较长，建议先确认每月消耗是否稳定再做长期投入。`
    : custom.length
      ? `归档资料中${b.name}未列示传统按月重置年付，而是提供全年共用总量型方案 ${custom[0].name}（¥${custom[0].priceCny}，全年 ${custom[0].trafficGb}GB）。此类方案适合月度用量波动较大、不希望流量按月清零的用户，核算时须区分全年总量与月度配额。`
      : `当前归档参考清单里${b.name}没有单独列示年付或全年总量型档位，读者可按当前收录的 ${b.tiers.length} 档方案灵活按需订阅。若官方后续上线季付或年付活动，建议重新计算单 GB 折算成本并与月付方案比对。`;
  const onetimeDesc = onetime.length
    ? `${b.name}归档收录了 ${onetime.length} 档一次性不限时流量包，起跳档位为 ${onetime[0].name}（参考价 ¥${onetime[0].priceCny}，总量 ${onetime[0].trafficGb}GB）。这类流量池通常不按自然月清零，较适合作为日常主力服务之外的应急备份或低频出差使用。`
    : `当前归档资料中${b.name}暂未收录一次性不限时流量包，其现有档位均需遵循对应订阅周期结算。如果您更看重长期保留不清零的备用流量池，可以在站内费率对比页勾选一次性不限时类型筛选其他候选品牌。`;
  const officialDesc = b.officialUrl
    ? `本站已将${b.name}的独立无参官网地址（${b.officialUrl}）与带邀请参数的推广直链分开保存，方便读者按需核对官方信息或使用带参入口注册。两个字段相互独立，本站不会将带参推广地址冒充为无参主域。`
    : `当前归档资料仅收录了${b.name}带邀请参数的推广直链，暂未单独核实其独立无参主域名，因此官网字段保持留空处理，不擅自截断或拼造主域。点击站内直达入口时会完整保留原始参数与大小写，并附带推广关系说明。`;

  const items = [
    {
      id: `${b.slug}-faq-01`,
      category: '套餐概览',
      question: `${b.name}目前在参考资料中共有多少档可选套餐？`,
      answer: `依据二零二六年十二月归档参考口径，${b.name}共收录 ${b.tiers.length} 档套餐，价格区间覆盖参考价 ¥${minTier.priceCny}（${minTier.name}）至 ¥${maxTier.priceCny}（${maxTier.name}）。由于服务商可能调整在售档位与活动规则，实际可购买清单请以对应服务商结账页面为准。`
    },
    {
      id: `${b.slug}-faq-02`,
      category: '月付方案',
      question: `${b.name}的月付门槛是多少，适合初次尝试吗？`,
      answer: monthlyDesc
    },
    {
      id: `${b.slug}-faq-03`,
      category: '优惠核验',
      question: `订阅${b.name}时有没有可用的公开优惠码？`,
      answer: promoDesc
    },
    {
      id: `${b.slug}-faq-04`,
      category: '周期比较',
      question: `${b.name}是否提供年付或全年总量型套餐？`,
      answer: annualDesc
    },
    {
      id: `${b.slug}-faq-05`,
      category: '备用流量',
      question: `${b.name}有没有适合做备用的不限时流量包？`,
      answer: onetimeDesc
    },
    {
      id: `${b.slug}-faq-06`,
      category: '线路与协议',
      question: `${b.name}归档资料标注了哪些线路属性与传输协议？`,
      answer: `当前归档资料标注${b.name}采用“${b.lineType}”口径，协议支持字段为 ${b.protocols.join(' 与 ')}。需要提醒的是，线路名称仅反映常规描述，实际连通率与延迟受本地宽带、高峰并发与客户端参数共同影响，本站未对该品牌发布独立实测速度评分。`
    },
    {
      id: `${b.slug}-faq-07`,
      category: '链接来源',
      question: `本站展示的${b.name}访问链接与官网地址如何区分？`,
      answer: officialDesc
    },
    {
      id: `${b.slug}-faq-08`,
      category: '排名说明',
      question: `${b.name}在站内名录中的第 ${b.rank} 名是如何确定的？`,
      answer: `${b.name}当前位列本站统一名录第 ${b.rank} 名，该排序由本站持久化排名规则（固定名次与一次锁定区间）决定，并在全站首页、名录页、详情页与页脚保持完全一致。它属于站内展示顺序规则，并不等同于晚高峰独立测速名次或第三方权威评级。`
    },
    {
      id: `${b.slug}-faq-09`,
      category: '客户端兼容',
      question: `使用主流代理客户端配置${b.name}订阅时要注意什么？`,
      answer: `由于${b.name}归档协议涉及 ${b.protocols.join(' / ')}，选购前请先核对常用客户端软件（如桌面端或移动端主流开源工具）的版本是否完整支持对应协议及订阅格式。导入订阅后建议先确认分流规则与系统代理状态，并妥善保存原始订阅地址避免泄露。`
    },
    {
      id: `${b.slug}-faq-10`,
      category: '适用与风险',
      question: `哪些读者更适合重点比较${b.name}，下单前应核对哪些信息？`,
      answer: `结合现有档位结构，${b.name}较适合关注「${b.bestFor[0]}」等需求的读者纳入候选清单。下单前建议逐项核对官方实时价格、流量重置日、设备连接限制、退款与售后条款，并以理性试错原则优先控制单次预付金额，避免盲目追高长期支出。`
    }
  ];

  for (const it of items) {
    if (cnLen(it.answer) < 50) throw new Error(`FAQ answer too short (${cnLen(it.answer)}): ${it.id}`);
  }
  return { slug: b.slug, name: b.name, faqs: items };
});

fs.writeFileSync(path.join(dataDir, 'brand-faqs.json'), JSON.stringify(brandFaqs, null, 2), 'utf8');

// Verify unique FAQ questions across all 200 brand FAQs
const qSet = new Set();
for (const g of brandFaqs) {
  for (const f of g.faqs) {
    if (qSet.has(f.question)) throw new Error('Duplicate brand FAQ question: ' + f.question);
    qSet.add(f.question);
  }
}

// Build internal 200-article content plan (20 + 20 + 100 + 60 = 200; 20 shards x 10; 10 trial inside B1/S01)
const trial10 = [
  { id: 'A001', title: '节点导航里的线路名词拆解：IEPL、IPLC 与 BGP 的工程边界', slug: 'line-types-iepl-iplc-bgp-boundary', type: '基础概念解释', intent: '信息型', pillar: '线路与协议', kw: 'IEPL 与 IPLC 区别' },
  { id: 'A002', title: 'Clash Verge Rev 初次导入订阅与分流核对清单', slug: 'clash-verge-rev-import-checklist', type: '实操教程', intent: '任务型', pillar: '客户端指南', kw: 'Clash Verge Rev 订阅导入' },
  { id: 'A003', title: '订阅拉取失败与超时定位表：从本地 DNS 到代理端口逐层排查', slug: 'subscription-timeout-layer-diagnosis', type: '故障排查', intent: '解决型', pillar: '故障排障', kw: '机场订阅失败排查' },
  { id: 'A004', title: '月付、年付还是不限时流量包？三种计费周期的折算与风险边界', slug: 'billing-cycle-monthly-annual-onetime', type: '横向比较/决策', intent: '商业型', pillar: '资费与选型', kw: '月付年付不限时比较' },
  { id: 'A005', title: '环球梯 10 档归档参考套餐结构拆解：单 GB 区间与适用人群', slug: 'huanqiuti-tier-structure-analysis', type: '深度档案/数据分析', intent: '品牌型', pillar: '品牌档案', kw: '环球梯套餐分析' },
  { id: 'A006', title: '低价机场选购避坑清单：如何辨别过度承诺与不可核验宣传', slug: 'low-price-service-risk-checklist', type: '风险避坑', intent: '决策型', pillar: '风险与合规', kw: '便宜机场避坑' },
  { id: 'A007', title: '轻量办公与多设备协同：预算 20–40 元月付档位怎么选', slug: 'light-office-multi-device-budget-guide', type: '场景方案', intent: '决策型', pillar: '场景选型', kw: '办公机场预算选择' },
  { id: 'A008', title: '大佬云与云界线归档套餐横向对照：周期、单价与优惠口径', slug: 'dalaoyun-vs-yunjiexian-plans', type: '1v1 品牌对比', intent: '商业型', pillar: '品牌对比', kw: '大佬云 云界线 对比' },
  { id: 'A009', title: 'VLESS 与 Trojan 协议在客户端兼容性上的实务差异', slug: 'vless-vs-trojan-client-compatibility', type: '基础概念解释', intent: '技术型', pillar: '线路与协议', kw: 'VLESS 与 Trojan 区别' },
  { id: 'A010', title: '2027 代理客户端选型图谱：四大系统平台维护难度与新手友好度', slug: 'client-selection-by-os-2027', type: '场景方案', intent: '任务型', pillar: '客户端指南', kw: '代理客户端推荐 2027' }
];

const planned = [];
for (let i = 0; i < trial10.length; i++) {
  const t = trial10[i];
  planned.push({
    ...t,
    batch: 'B1',
    shard: 'S01',
    isTrial: true,
    faqTarget: 10,
    status: 'planned'
  });
}

// 19 remaining brand deep profiles (excluding Huanqiuti already A005)
const nonHqtBrands = brands.filter((b) => b.slug !== 'huanqiuti');
const extraTopics = [];

// 19 brand dossiers
for (const b of nonHqtBrands) {
  extraTopics.push({
    title: `${b.name}归档套餐结构与选购边界分析（2027 参考口径）`,
    slug: `${b.slug}-plan-structure-2027`,
    type: '深度档案/数据分析',
    intent: '品牌型',
    pillar: '品牌档案',
    kw: `${b.name} 套餐分析`
  });
}

// 25 unique 1v1 comparisons
const compPairs = [
  ['huanqiuti', 'dalaoyun'], ['huanqiuti', 'yunjixiexian'], ['huanqiuti', 'liulianyun'], ['huanqiuti', 'shandianshu'], ['huanqiuti', 'shenxingjiasu'],
  ['huanqiuti', 'shanyue'], ['huanqiuti', 'jilianyun'], ['huanqiuti', 'guangsuyun'], ['huanqiuti', 'guangnianti'], ['huanqiuti', 'tiziyun'],
  ['dalaoyun', 'liulianyun'], ['dalaoyun', 'shandianshu'], ['dalaoyun', 'shenxingjiasu'], ['dalaoyun', 'shanyue'], ['dalaoyun', 'langwang'],
  ['yunjixiexian', 'kexinyun'], ['yunjixiexian', 'sujie'], ['yunjixiexian', 'bianyuanjiedian'], ['liulianyun', 'shenxingjiasu'], ['liulianyun', 'shandianshu'],
  ['jilianyun', 'guangsuyun'], ['jilianyun', 'guangnianti'], ['tiziyun', 'feiv'], ['muguangjiasu', 'lingdongyun'], ['yinxingren', 'langwang']
];
for (const [s1, s2] of compPairs) {
  const b1 = brands.find((x) => x.slug === s1);
  const b2 = brands.find((x) => x.slug === s2);
  extraTopics.push({
    title: `${b1.name}对比${b2.name}：计费周期、折算单价与优惠口径差异`,
    slug: `compare-${s1}-and-${s2}`,
    type: '1v1 品牌对比',
    intent: '商业型',
    pillar: '品牌对比',
    kw: `${b1.name} ${b2.name} 对比`
  });
}

// Topic clusters to fill up to exactly 190 remaining topics (19+25=44 done, need 146 more)
const topicPool = [
  ['客户端指南', '实操教程', '任务型', [
    ['Shadowrocket 订阅导入与规则模式切换要点', 'shadowrocket-import-and-routing-mode', 'Shadowrocket 订阅教程'],
    ['Stash 在 iOS 与 macOS 上的配置同步与回滚思路', 'stash-ios-macos-sync-guide', 'Stash 配置同步'],
    ['v2rayN Windows 版系统代理与路由分流基础设置', 'v2rayn-windows-proxy-routing', 'v2rayN 教程'],
    ['v2rayNG Android 端省电策略与后台保活排查', 'v2rayng-android-battery-guide', 'v2rayNG 设置'],
    ['FlClash 多端界面差异与订阅更新周期设置', 'flclash-multi-platform-settings', 'FlClash 使用教程'],
    ['Mihomo 内核核心字段解读：dns、rules 与 tun 基础项', 'mihomo-core-config-fields', 'Mihomo 配置解读'],
    ['sing-box 配置结构入门与旧版格式迁移注意事项', 'sing-box-config-basics-migration', 'sing-box 配置教程'],
    ['Hiddify 跨平台客户端订阅格式兼容检查表', 'hiddify-subscription-compatibility-check', 'Hiddify 兼容性'],
    ['Karing 桌面与移动端规则集导入步骤与常见问题', 'karing-ruleset-import-steps', 'Karing 使用教程'],
    ['OpenClash 旁路由模式下常见 DNS 回环误区', 'openclash-bypass-dns-loop-notes', 'OpenClash 配置'],
    ['Clash Mi 轻量客户端适合哪类设备与日常场景', 'clash-mi-lightweight-client-guide', 'Clash Mi 教程'],
    ['Surge 规则分流优先级概念与调试日志读法', 'surge-rule-priority-log-reading', 'Surge 规则教程'],
    ['Quantumult X 订阅解析与分流重写基础辨析', 'quantumult-x-subscription-basics', 'Quantumult X 教程'],
    ['TUN 模式与系统代理模式在桌面端的应用边界', 'tun-vs-system-proxy-desktop', 'TUN 模式 区别'],
    ['代理客户端版本升级前必须备份的四类本地文件', 'client-upgrade-backup-checklist', '客户端升级备份'],
    ['命令行工具走本地代理端口的环境变量配置方法', 'terminal-proxy-env-setup', '终端代理配置'],
    ['浏览器插件代理与系统全局代理的优先级冲突', 'browser-extension-vs-system-proxy', '浏览器代理冲突'],
    ['多设备同步客户端配置时如何避免敏感链接泄露', 'multi-device-config-privacy', '订阅链接安全'],
    ['客户端测速按钮的结果为何只作参考不代表真实下载', 'client-ping-vs-real-throughput', '客户端延迟误区'],
    ['旧版 Clash 配置迁移至 Mihomo 时的常见报错对照', 'clash-to-mihomo-migration-errors', 'Clash 迁移 Mihomo'],
    ['局域网共享代理开关的安全范围与防火墙提醒', 'lan-proxy-sharing-safety', '局域网代理安全'],
    ['自动更新订阅导致自定义规则被覆盖的预防办法', 'prevent-subscription-overwrite-rules', '订阅覆盖规则'],
    ['iOS 后台切换网络后连接假死的恢复步骤', 'ios-network-switch-recovery', 'iOS 代理断流'],
    ['Windows 睡眠唤醒后系统代理残留导致断网修复', 'windows-sleep-proxy-reset', '系统代理残留修复'],
    ['macOS 网络位置切换与代理服务冲突排查', 'macos-network-location-proxy-fix', 'macOS 代理排查'],
    ['Android 分应用代理设置中容易漏选的系统组件', 'android-per-app-proxy-notes', '分应用代理设置']
  ]],
  ['线路与协议', '基础概念解释', '技术型', [
    ['Shadowsocks 与 Trojan 协议结构及适用场景对比', 'shadowsocks-vs-trojan-structure', 'Shadowsocks Trojan 区别'],
    ['Hysteria 2 在弱网与高丢包环境中的设计特征与局限', 'hysteria2-weak-network-traits', 'Hysteria 2 特点'],
    ['Reality 传输握手原理简述与客户端版本依赖', 'reality-handshake-version-notes', 'VLESS Reality 原理'],
    ['中转线路与直连线路在跨境链路上的本质差异', 'relay-vs-direct-line-difference', '中转与直连区别'],
    ['原生 IP、广播 IP 与机房 IP 的常见误解澄清', 'native-vs-broadcast-ip-myths', '原生 IP 概念'],
    ['独享 IP 与共享出口 IP 在风控场景下的风险对比', 'dedicated-vs-shared-ip-risk', '独享 IP 与共享 IP'],
    ['流量倍率 1x、2x 与高峰倍率的账单折算演示', 'traffic-multiplier-billing-math', '流量倍率计算'],
    ['网络延迟、抖动与丢包率对日常体验的不同权重', 'latency-jitter-packet-loss-weight', '延迟 抖动 丢包'],
    ['香港、日本、新加坡与美国节点的物理延迟参考边界', 'hk-jp-sg-us-distance-latency', '节点地区延迟边界'],
    ['DNS 泄漏原理及自检本地解析链路的基本步骤', 'dns-leak-check-basics', 'DNS 泄漏检测'],
    ['IPv6 开启后绕过分流规则的现象与排查思路', 'ipv6-bypass-routing-diagnosis', 'IPv6 分流排查'],
    ['TCP 与 UDP 转发在语音通话与游戏加速上的区别', 'tcp-udp-forwarding-difference', 'UDP 转发区别'],
    ['MTU 异常引发网页打不开或图片半截加载的原因', 'mtu-fragmentation-proxy-notes', 'MTU 代理问题'],
    ['TLS 证书校验失败在订阅更新与节点连接中的含义', 'tls-cert-verify-error-meaning', 'TLS 校验失败'],
    ['HTTP 代理与 SOCKS5 代理端口在应用层的差异', 'http-vs-socks5-local-port', 'HTTP SOCKS5 区别'],
    ['Fake-IP 与 Redir-Host 两种 DNS 解析模式对比', 'fake-ip-vs-redir-host-dns', 'Fake-IP 对比'],
    ['SNI 与域名分流规则在现代 HTTPS 中的配合逻辑', 'sni-domain-routing-logic', 'SNI 分流原理'],
    ['晚高峰拥塞产生的原因：从本地宽带出口到跨境段', 'evening-peak-congestion-causes', '晚高峰拥塞原因'],
    ['机场测速图里的峰值带宽与单线程体验为何差异巨大', 'speedtest-peak-vs-single-thread', '测速图 单线程'],
    ['订阅链接的 Base64 与 YAML 格式分别适合什么工具', 'base64-vs-yaml-subscription', '订阅格式区别'],
    ['节点命名规范解读：倍率、地区与用途标签怎么看', 'node-naming-tags-guide', '节点命名解读'],
    ['DoH 与 DoT 加密 DNS 接入时的响应速度权衡', 'doh-vs-dot-dns-tradeoffs', 'DoH DoT 区别'],
    ['BGP 多线接入解决的是哪一段网络的互联问题', 'bgp-multi-line-problem-solved', 'BGP 线路作用'],
    ['WebRTC 暴露局域网地址的原理与浏览器关闭方法', 'webrtc-ip-exposure-mitigation', 'WebRTC 泄漏防护'],
    ['端口复用与连接保持对移动设备耗电的影响评估', 'keepalive-mobile-battery-impact', '代理耗电评估'],
    ['为什么同一份订阅在不同运营商宽带下表现迥异', 'isp-difference-same-subscription', '电信联通移动差异']
  ]],
  ['资费与选型', '横向比较/决策', '商业型', [
    ['预算 10 元以内月付档位有哪些真实选择与限制', 'budget-under-10-cny-monthly', '10元以下月付机场'],
    ['预算 15–25 元月付区间：20 家品牌参考档位总览', 'budget-15-to-25-cny-overview', '20元左右月付机场'],
    ['预算 25–45 元月付区间：进阶流量与单 GB 折算', 'budget-25-to-45-cny-analysis', '30元月付机场推荐'],
    ['预算 50 元以上大流量月付适合哪些高频场景', 'heavy-traffic-50-plus-monthly', '大流量月付机场'],
    ['学生群体 100 元以内年付方案对比：月均流量怎么算', 'student-annual-under-100-cny', '学生年付机场'],
    ['不限时一次性流量包全景盘点：哪些品牌归档收录', 'onetime-traffic-pack-overview', '不限时流量包机场'],
    ['全年共用总量包（custom）与按月重置年付的成本对比', 'annual-pool-vs-monthly-reset', '全年总量包对比'],
    ['公开优惠码使用边界：20 家品牌折扣口径逐家核查', 'promo-codes-boundary-check-2027', '机场优惠码汇总'],
    ['主力加备用组合方案：如何把总月成本控制在 30 元内', 'primary-backup-combo-under-30', '主备机场搭配'],
    ['单 GB 成本最低等于最划算吗？隐性倍率与浪费率剖析', 'lowest-per-gb-hidden-waste', '单GB成本 误区'],
    ['低频出差与备用保活：按需买断还是极低月付更合算', 'travel-backup-buyout-vs-mini', '出差备用机场'],
    ['如何用月均有效流量公式反推自己该选哪一档套餐', 'monthly-usage-formula-guide', '机场流量估算'],
    ['月付 100GB、200GB 与 500GB 分别能支撑哪些活动', 'traffic-100-200-500gb-scenarios', '流量档位换算'],
    ['双十一或年末年付活动该不该追：预付风险评估框架', 'annual-promo-risk-framework', '年付活动风险'],
    ['同价格档位横评：为什么不同品牌的流量重置规则不同', 'same-price-reset-rule-diffs', '套餐重置规则对比'],
    ['无公开优惠码品牌怎么公平比较实际到手价', 'fair-compare-no-promo-brands', '无优惠码比价'],
    ['月付切年付的最佳时机与三条自检标准', 'when-to-switch-monthly-to-annual', '月付转年付时机'],
    ['购买多份廉价月付不如一份清晰档位？维护成本计算', 'multiple-cheap-vs-one-clear', '多订阅维护成本'],
    ['价格变动追踪方法：如何识别历史归档价与当前实价', 'price-history-vs-checkout-price', '历史价格与现价'],
    ['常见季付、半年付、年付折扣与资金占用周期表', 'cycle-discount-vs-capital-lock', '订阅周期资金成本'],
    ['零基础看懂套餐页小字条款：设备数、倍率与重置日', 'reading-plan-fine-print-guide', '套餐条款解读'],
    ['小众低频用户年度总预算 100 元以内的配置思路', 'low-frequency-100-cny-annual', '百元年度机场预算'],
    ['重度下载与 4K 视频场景如何避免月底提前断流', 'heavy-video-avoid-throttling', '4K 视频流量预算'],
    ['如何判断自己真的需要双协议（VLESS+Trojan）品牌', 'do-you-need-dual-protocol', '双协议品牌价值']
  ]],
  ['场景选型', '场景方案', '决策型', [
    ['外贸与跨境电商办公选型要点：稳定连接与账号合规', 'cross-border-ecommerce-selection', '跨境电商机场'],
    ['AI 工具日常访问场景选型：延迟、出口与风控说明', 'ai-tools-network-selection-notes', 'AI 工具机场选择'],
    ['科研检索与开发依赖下载：包管理器代理分流思路', 'developer-research-proxy-setup', '开发者代理配置'],
    ['流媒体观看带宽估算与常见地区版权边界提醒', 'streaming-bandwidth-and-bounds', '流媒体机场估算'],
    ['远程办公视频会议与代理分流冲突的避免方案', 'remote-meeting-split-routing', '视频会议分流'],
    ['移动端通勤多场景切换（Wi-Fi 与蜂窝）的配置要点', 'mobile-commute-network-switch', '手机机场选型'],
    ['桌面端多浏览器环境下的独立代理分配技巧', 'desktop-multi-browser-proxy', '多浏览器代理分配'],
    ['家庭多终端共存场景：路由器分流与独立客户端取舍', 'home-multi-device-router-vs-app', '多设备机场方案'],
    ['临时出国差旅与回国访问边界：订阅方案准备清单', 'business-trip-prep-checklist', '出差网络方案'],
    ['平板与电子书等低功耗设备的轻量配置建议', 'tablet-lightweight-proxy-tips', '平板代理设置'],
    ['设计协作与云端大文件同步的流量消耗估算', 'cloud-sync-large-file-traffic', '云同步流量估算'],
    ['社媒运营团队协作中常见的 IP 环境混乱风险', 'social-ops-ip-hygiene-notes', '社媒网络风险'],
    ['代码托管平台推送与拉取走代理的最小影响配置', 'git-push-pull-proxy-minimal', 'Git 代理配置'],
    ['学术文献查阅与翻译插件并存时的域名分流表', 'academic-research-domain-rules', '文献查阅分流'],
    ['双卡双待安卓手机流量节省与自动切换建议', 'dual-sim-android-proxy-tips', '安卓代理省流'],
    ['Linux 桌面与无头服务器临时拉取依赖的代理思路', 'linux-headless-proxy-basics', 'Linux 代理基础'],
    ['NAS 备份工具与局域网代理规则隔离注意点', 'nas-backup-lan-proxy-isolation', 'NAS 代理隔离'],
    ['游戏更新下载与联机延迟需求为何要分开看待', 'game-download-vs-ping-routing', '游戏加速 区别'],
    ['教育网与校园网环境下使用代理客户端的限制提示', 'campus-network-proxy-notes', '校园网代理限制'],
    ['低配老旧电脑选择轻量代理内核的资源占用对比', 'low-spec-pc-lightweight-core', '低配电脑客户端']
  ]],
  ['故障排障', '故障排查', '解决型', [
    ['导入订阅提示解析错误或格式不受支持的排查路径', 'fix-subscription-parse-error', '订阅解析错误'],
    ['所有节点同时超时但本地网页正常时的五步检查法', 'all-nodes-timeout-five-steps', '节点全部超时'],
    ['本地系统时间偏差导致 VLESS 或 Trojan 连接失败', 'clock-skew-causes-auth-fail', '系统时间 节点失败'],
    ['开启系统代理后国内网站变慢的分流规则修正思路', 'fix-slow-domestic-sites-proxy', '国内网站变慢'],
    ['订阅可以更新但节点列表为空的常见原因归纳', 'empty-node-list-after-update', '节点列表为空'],
    ['Windows 端口被占用导致内核启动失败的快速定位', 'windows-port-conflict-fix', '代理端口被占用'],
    ['杀毒软件或防火墙拦截代理核心进程的核查与放行', 'antivirus-firewall-block-core', '杀毒拦截代理'],
    ['开启 TUN 模式后局域网打印机或 NAS 无法访问修复', 'tun-mode-lan-device-unreachable', 'TUN 局域网断连'],
    ['代理软件正常退出后浏览器依然提示无网络怎么办', 'browser-no-net-after-exit', '退出代理断网'],
    ['DNS 污染或缓存未刷新引发域名打不开的清理步骤', 'flush-dns-cache-after-switch', 'DNS 缓存清理'],
    ['部分 HTTPS 网站证书报错而其他网站正常的原因', 'partial-https-cert-error-fix', 'HTTPS 证书报错'],
    ['移动网络切换后客户端显示已连接但无流量的修复', 'connected-no-traffic-mobile', '已连接无流量'],
    ['Clash 规则集远程文件下载失败时的本地回退方案', 'ruleset-download-fail-fallback', '规则集下载失败'],
    ['同一节点昨天可用今天突然高延迟的判断与切换策略', 'sudden-high-latency-checklist', '节点突然高延迟'],
    ['macOS 权限弹窗未批准导致 TUN 虚拟网卡建立失败', 'macos-tun-permission-fix', 'macOS TUN 权限'],
    ['路由器时间同步异常引发 OpenClash 整体失效定位', 'openclash-ntp-sync-failure', 'OpenClash 失效'],
    ['软件升级后原有配置无法启动的降级与日志导出法', 'rollback-after-client-upgrade', '客户端降级回滚'],
    ['分流规则误匹配导致公司内网域名无法打开的排除法', 'exclude-intranet-domains-rules', '内网域名绕过'],
    ['订阅流量显示异常或耗尽过快时的后台核对清单', 'unexpected-traffic-drain-check', '流量异常消耗'],
    ['如何截取脱敏诊断日志给技术支持而不泄露订阅链接', 'share-redacted-logs-safely', '脱敏日志排查']
  ]],
  ['风险与合规', '风险避坑', '决策型', [
    ['免费机场与公共订阅的隐私暴露与中间人风险拆解', 'free-proxy-privacy-risks', '免费机场风险'],
    ['“一元机场”“无限流量”宣传背后的成本逻辑与风险提示', 'one-yuan-unlimited-cost-math', '一元机场风险'],
    ['虚假测速图常见破绽：如何从截图细节识别无效对比', 'spot-fake-speedtest-charts', '虚假测速识别'],
    ['机场官网临时打不开等于跑路吗？理性核验五步法', 'website-down-vs-shutdown-check', '机场官网打不开'],
    ['订阅链接泄露后可能造成哪些风险与第一时间重置流程', 'subscription-url-leak-reset', '订阅泄露重置'],
    ['VPN 与机场代理在架构、计费与隐私模型上的客观差异', 'vpn-vs-airport-proxy-models', 'VPN 与机场区别'],
    ['付费 VPN、自建节点与商业订阅服务三类方案适用边界', 'commercial-vpn-selfhost-airport', 'VPN 代理 自建 对比'],
    ['使用代理软件时的本地隐私卫生与浏览器隔离基础', 'proxy-local-privacy-hygiene', '代理隐私保护'],
    ['遇到推广夸张承诺与绝对化宣传词的独立判断框架', 'evaluate-exaggerated-claims', '机场夸张宣传避坑'],
    ['为什么不应把固定业务排名当成客观质量背书', 'business-rank-vs-objective-test', '固定排名 评测区分'],
    ['账号安全习惯：独立邮箱、强密码与二次验证设置', 'account-security-habits-guide', '订阅账号安全'],
    ['长期订阅失联后的替代方案迁移与数据保存清单', 'service-change-migration-plan', '机场替代迁移'],
    ['退款与售后条款阅读要点：哪些情况通常不退费', 'refund-policy-reading-notes', '机场退款条款'],
    ['开源代理客户端下载来源核验：谨防山寨仿冒安装包', 'verify-opensource-client-source', '开源客户端防仿冒'],
    ['多品牌横向比价中常见的“隐藏倍率与年付月均”陷阱', 'compare-hidden-multiplier-traps', '隐藏倍率陷阱'],
    ['网络加速器与游戏加速器同通用代理工具的区别', 'game-accelerator-vs-proxy', '游戏加速器 区别'],
    ['公开分享节点二维码或配置文件带来的合规与安全隐患', 'avoid-sharing-qr-configs', '配置分享风险'],
    ['如何在缺乏实测条件时仍保持克制可信的选购决策', 'make-decisions-without-speedtests', '无实测选购方法'],
    ['服务商变更域名后的真伪辨认思路与防钓鱼提醒', 'verify-domain-change-phishing', '防钓鱼域名核验'],
    ['长期网络配置维护年度复查表：清理废旧规则与冗余订阅', 'annual-network-audit-checklist', '年度配置复查'],
    ['为什么“全网最快”“绝对安全”这类断言本身不可信', 'why-absolute-claims-unreliable', '绝对化宣传辨别'],
    ['从 20 家核心名录理解透明资料披露的重要性', 'transparent-data-disclosure-value', '透明披露价值'],
    ['新手常见的十个代理配置认知误区与纠偏说明', 'ten-beginner-proxy-myths', '代理新手误区'],
    ['跨境工具使用中的合规边界与本地安全常识', 'responsible-network-usage-notes', '合规使用边界'],
    ['评测站自身如何区分资料归档、编辑判断与商业推广', 'how-review-site-separates-facts', '评测透明度'],
    ['数据来源与更新时间对选购参考价值的真实意义', 'data-freshness-source-meaning', '数据来源与时效'],
    ['使用单 GB 计算器时应同时核对的四个非价格变量', 'four-non-price-factors-calc', '选购非价格因素'],
    ['把订阅服务当作短期可替换工具的理性消费观', 'treat-subscription-as-replaceable', '理性订阅观念'],
    ['网络不稳定时先查本地设备再怪服务商的客观顺序', 'local-first-troubleshooting-order', '先查本地再换线'],
    ['构建个人主备双订阅时的预算上限与切换测试习惯', 'personal-redundancy-habit', '主备切换习惯']
  ]]
];

for (const [pillar, type, intent, arr] of topicPool) {
  for (const [title, slug, kw] of arr) {
    extraTopics.push({ title, slug, type, intent, pillar, kw });
  }
}

// Trim or verify exact count = 190
console.log('EXTRA_TOPICS_AVAILABLE=' + extraTopics.length);
if (extraTopics.length < 190) {
  throw new Error('Need 190 extra topics, got ' + extraTopics.length);
}
const chosen190 = extraTopics.slice(0, 190);

for (let i = 0; i < chosen190.length; i++) {
  const num = 11 + i; // A011..A200
  const id = 'A' + String(num).padStart(3, '0');
  let batch = 'B1';
  if (num <= 20) batch = 'B1';
  else if (num <= 40) batch = 'B2';
  else if (num <= 140) batch = 'B3';
  else batch = 'B4';
  const shardIdx = Math.ceil(num / 10);
  const shard = 'S' + String(shardIdx).padStart(2, '0');
  planned.push({
    id,
    ...chosen190[i],
    batch,
    shard,
    isTrial: false,
    faqTarget: 10,
    status: 'planned'
  });
}

// Check uniqueness of ID, title, slug, kw
const ids = new Set(), titles = new Set(), slugs = new Set(), kws = new Set();
const batchCounts = { B1: 0, B2: 0, B3: 0, B4: 0 };
const shardCounts = {};
for (const a of planned) {
  if (ids.has(a.id)) throw new Error('Dup id: ' + a.id);
  if (titles.has(a.title)) throw new Error('Dup title: ' + a.title);
  if (slugs.has(a.slug)) throw new Error('Dup slug: ' + a.slug);
  if (kws.has(a.kw)) throw new Error('Dup kw: ' + a.kw);
  ids.add(a.id); titles.add(a.title); slugs.add(a.slug); kws.add(a.kw);
  batchCounts[a.batch]++;
  shardCounts[a.shard] = (shardCounts[a.shard] || 0) + 1;
}

fs.writeFileSync(
  path.join(planDir, 'articles-plan-200.json'),
  JSON.stringify({
    project: '2027 节点导航站',
    domain: 'https://2027daohang.homes',
    generatedAt: '2026-12-20',
    totalPlanned: planned.length,
    publishedCount: 0,
    batchCounts,
    shardCount: Object.keys(shardCounts).length,
    trialCount: planned.filter((p) => p.isTrial).length,
    trialTypes: [...new Set(planned.filter((p) => p.isTrial).map((p) => p.type))],
    articles: planned
  }, null, 2),
  'utf8'
);

console.log('SSOT_OK BRANDS=' + brands.length + ' TIERS=' + totalTiers + ' HQT_TIERS=' + HQT_TIERS.length);
console.log('RANK_ORDER=' + rankingOrder.map((r) => `${r.rank}:${r.name}`).join(', '));
console.log('BRAND_FAQS=' + (brandFaqs.length * 10) + ' UNIQUE_Q=' + qSet.size);
console.log('ARTICLES_PLANNED=' + planned.length + ' BATCHES=' + JSON.stringify(batchCounts) + ' SHARDS=' + Object.keys(shardCounts).length + ' TRIAL=' + planned.filter((p) => p.isTrial).length);
