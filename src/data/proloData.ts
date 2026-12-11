import type { CareGuideline, FaqItem, IndicationId, InspectContent, ReferenceItem } from './prpData';
import type { HealingPhaseId } from '../model/efficacyModel';

export type ProloChapterId = 'prolo_prep' | 'prolo_mechanism' | 'prolo_sites';

export type ProloConcentration = '12.5' | '15' | '25';

export type ProloLayerId = 'osmotic' | 'mildInflam' | 'fibroblasts' | 'collagen';

export type ProloSiteId =
  | 'ankle_laxity'
  | 'achilles_tendon'
  | 'knee_mcl'
  | 'si_ligament'
  | 'lumbar_ligament'
  | 'plantar_enthesis';

export interface ProloPrepStageInfo {
  id: 'mix' | 'ultrasound' | 'inject';
  stepNumber: number;
  title: string;
  shortLabel: string;
  tStart: number;
  tEnd: number;
  tFocus: number;
  durationBadge: string;
  summary: string;
  keyMetrics: { label: string; value: string }[];
}

export interface ProloConcentrationSpec {
  id: ProloConcentration;
  label: string;
  shortLabel: string;
  percentNum: number;
  dextrose50Ml: number;
  salineLidoMl: number;
  dextroseRatio: number;
  targetUse: string;
  summary: string;
}

export interface ProloMechanismPillarInfo {
  id: ProloLayerId;
  badge: string;
  title: string;
  accentColor: string;
  summary: string;
  factors: { name: string; role: string; color: string }[];
}

export interface ProloSiteInfo {
  id: ProloSiteId;
  name: string;
  shortName: string;
  subtitle: string;
  categoryTag: string;
  concentrationBadge: string;
  summary: string;
  untreatedOutcome: string;
  coursePlan: string;
  onsetWindow: string;
  guidanceNote: string;
  rehabHighlight: string;
  curveMappingId: IndicationId;
}

export const PROLO_CHAPTER_META: {
  id: ProloChapterId;
  step: number;
  title: string;
  shortTitle: string;
}[] = [
  { id: 'prolo_prep', step: 1, title: '浓度配制与超声止点注射', shortTitle: '1. 配制与注射' },
  { id: 'prolo_mechanism', step: 2, title: '外踝松弛增生加固与疗效', shortTitle: '2. 加固机制与疗效' },
  { id: 'prolo_sites', step: 3, title: '常见韧带/肌腱适用部位', shortTitle: '3. 适用部位' },
];

export const PROLO_PREP_STAGES: ProloPrepStageInfo[] = [
  {
    id: 'mix',
    stepNumber: 1,
    title: '浓度配比调配',
    shortLabel: '浓度配比',
    tStart: 0,
    tEnd: 0.34,
    tFocus: 0.16,
    durationBadge: '无需抽血',
    summary: '采用 50% 医用高渗葡萄糖原液 + 0.9% 生理盐水 + 少量利多卡因，按部位需求调配 12.5% / 15% / 25% 精准浓度，不含激素、无需抽血。',
    keyMetrics: [
      { label: '采血需求', value: '0 mL（免抽血）' },
      { label: '核心成分', value: '50% 葡萄糖稀释' },
      { label: '是否含激素', value: '纯无激素配方' },
    ],
  },
  {
    id: 'ultrasound',
    stepNumber: 2,
    title: '实时超声定位止点',
    shortLabel: '超声定位',
    tStart: 0.34,
    tEnd: 0.68,
    tFocus: 0.52,
    durationBadge: '约 3 分钟',
    summary: '高频超声清晰分辨松弛韧带与退变肌腱附着骨面（Enthesis）的低回声薄弱区，平面内进针安全避开血管神经束。',
    keyMetrics: [
      { label: '引导方式', value: '平面内超声' },
      { label: '目标靶面', value: '腱骨/韧带止点' },
      { label: '安全边界', value: '避让血管神经' },
    ],
  },
  {
    id: 'inject',
    stepNumber: 3,
    title: '止点多点微量注射',
    shortLabel: '止点注射',
    tStart: 0.68,
    tEnd: 1.0,
    tFocus: 0.88,
    durationBadge: '门诊 15 分钟',
    summary: '针尖精准抵近骨附着点分点微量注药，建立短暂局部渗透压梯度，安全唤醒自身成纤维细胞启动胶原增厚收紧。',
    keyMetrics: [
      { label: '单点剂量', value: '0.5–1.0 mL/点' },
      { label: '常规疗程', value: '3–4 次巩固' },
      { label: '门诊耗时', value: '约 15 分钟' },
    ],
  },
];

export const PROLO_CONCENTRATIONS: Record<ProloConcentration, ProloConcentrationSpec> = {
  '12.5': {
    id: '12.5',
    label: '12.5% 温和低高渗',
    shortLabel: '12.5%',
    percentNum: 12.5,
    dextrose50Ml: 2.5,
    salineLidoMl: 7.5,
    dextroseRatio: 0.25,
    targetUse: '浅表肌腱 / 足底止点 / 初次评估',
    summary: '50% 原液 2.5 mL + 生理盐水/利多卡因 7.5 mL（共 10 mL）。刺激温和、术后酸胀轻微，适合浅表小止点与敏感部位。',
  },
  '15': {
    id: '15',
    label: '15% 标准韧带/肌腱',
    shortLabel: '15% 标准',
    percentNum: 15,
    dextrose50Ml: 3.0,
    salineLidoMl: 7.0,
    dextroseRatio: 0.3,
    targetUse: '外踝 ATFL / 膝 MCL / 跟腱病',
    summary: '50% 原液 3.0 mL + 生理盐水/利多卡因 7.0 mL（共 10 mL）。运动康复诊所最常用主力浓度，兼顾舒适度与胶原加固力度。',
  },
  '25': {
    id: '25',
    label: '25% 深层强效增稳',
    shortLabel: '25% 深层',
    percentNum: 25,
    dextrose50Ml: 5.0,
    salineLidoMl: 5.0,
    dextroseRatio: 0.5,
    targetUse: '骶髂关节 / 腰椎深层韧带',
    summary: '50% 原液 5.0 mL + 生理盐水/利多卡因 5.0 mL（共 10 mL）。高渗透梯度驱动力更强，专用于骨盆及腰骶深层粗厚韧带加固。',
  },
};

export const PROLO_MECHANISM_PILLARS: ProloMechanismPillarInfo[] = [
  {
    id: 'osmotic',
    badge: '阶段 1',
    title: '高渗渗透信号',
    accentColor: '#2dd4bf',
    summary: '高渗葡萄糖在骨附着点形成短暂渗透压差，安全“敲门”唤醒局部静息修复通路。',
    factors: [
      { name: '渗透压梯度', role: '促使止点周围局部水分短暂外渗并释放激活信号', color: '#2dd4bf' },
      { name: '止点微刺激', role: '不破坏健康纤维，仅精准标记松弛薄弱部位', color: '#5eead4' },
    ],
  },
  {
    id: 'mildInflam',
    badge: '阶段 2',
    title: '可控唤醒因子',
    accentColor: '#f59e0b',
    summary: '诱发前 2–4 天轻度可控修复微反应，募集内源 PDGF / TGF-β 信号而非破坏性炎症。',
    factors: [
      { name: 'PDGF / TGF-β', role: '诱导血管趋化与修复细胞向骨附着面聚集', color: '#f59e0b' },
      { name: '前2–4天微酸胀', role: '正常生物唤醒反应，期间须避开 NSAIDs 药物', color: '#fde047' },
    ],
  },
  {
    id: 'fibroblasts',
    badge: '阶段 3',
    title: '成纤维细胞招募',
    accentColor: '#38bdf8',
    summary: '成纤维细胞迁入松弛韧带间隙与止点交界区，启动胶原基质持续合成。',
    factors: [
      { name: '细胞迁入', role: '聚集于菲薄松弛的韧带纤维束周围', color: '#38bdf8' },
      { name: '基质合成启动', role: '逐日分泌新生胶原原纤维填补微隙', color: '#7dd3fc' },
    ],
  },
  {
    id: 'collagen',
    badge: '阶段 4',
    title: 'I 型胶原增厚收紧',
    accentColor: '#e2e8f0',
    summary: '随多次疗程与稳定康复负荷，新生胶原沿应力轴重排增粗，使松弛韧带实质收紧。',
    factors: [
      { name: '纤维增粗', role: '韧带截面积与骨面锚固强度逐次提升', color: '#e2e8f0' },
      { name: '韧带拉紧增稳', role: '显著减轻异常微晃动与反复扭伤倾向', color: '#10b981' },
    ],
  },
];

export const PROLO_SITES: ProloSiteInfo[] = [
  {
    id: 'ankle_laxity',
    name: '慢性踝外侧不稳（ATFL / CFL 松弛）',
    shortName: '踝外侧不稳',
    subtitle: '反复习惯性崴脚、外踝前外侧压痛及“打软脚”感',
    categoryTag: '韧带增稳',
    concentrationBadge: '15% 高渗加固',
    summary: '沿距腓前韧带（ATFL）及跟腓韧带（CFL）腓骨与距骨止点多点注射，促进胶原逐次增厚收紧，重建外踝机械张力。',
    untreatedOutcome: '松弛韧带无法自行回缩收紧，走不平路或转身切步易再次崴伤并累及软骨。',
    coursePlan: '3–4 次（每 3–4 周 1 次）',
    onsetWindow: '2–3 次后稳固提升',
    guidanceNote: '超声定位外踝腓骨前缘与距骨颈骨面精准注药',
    rehabHighlight: '配合提踵、单腿平衡垫及腓骨长短肌外翻抗阻训练',
    curveMappingId: 'ligament',
  },
  {
    id: 'achilles_tendon',
    name: '跟腱病 / 跟骨止点退变劳损',
    shortName: '跟腱病/止点',
    subtitle: '跟腱中段增粗压痛、跟骨结节止点晨僵疼痛及跑跳受限',
    categoryTag: '肌腱加固',
    concentrationBadge: '15% 高渗加固',
    summary: '超声定位跟腱中段低回声变性区与跟骨止点旁薄弱处微量分点注射，激发自身胶原有序重排并改善局部稳固度，规避激素脆断风险。',
    untreatedOutcome: '乏血供微裂隙易发展为硬质瘢痕结节，发力跑跳时反复刺痛。',
    coursePlan: '2–4 次（每 3–4 周 1 次）',
    onsetWindow: '4–6 周牵拉痛改善',
    guidanceNote: '超声长轴/短轴避开腱周血管与胫神经，精准覆盖止点/变性带',
    rehabHighlight: '第 2 周起配合渐进式跟腱离心提踵负荷训练',
    curveMappingId: 'tendon',
  },
  {
    id: 'knee_mcl',
    name: '膝内侧副韧带 / 鹅足止点劳损',
    shortName: '膝内侧副韧带',
    subtitle: '股骨内上髁压痛、屈膝或切步外翻牵扯不适',
    categoryTag: '膝周韧带',
    concentrationBadge: '15% 高渗加固',
    summary: '针对未完全断裂的 MCL 股骨与胫骨止点慢性松弛牵扯，逐次增厚纤维附着强度以减少内侧微晃。',
    untreatedOutcome: '内侧稳定结构长期微拉伤愈合不良，运动转身时内侧反复隐痛。',
    coursePlan: '2–4 次（每 3–4 周 1 次）',
    onsetWindow: '2 次左右牵痛改善',
    guidanceNote: '超声纵轴扫查股骨内上髁及胫骨内侧浅深层附着点',
    rehabHighlight: '联合股四头肌内侧头及腘绳肌协同稳定性训练',
    curveMappingId: 'ligament',
  },
  {
    id: 'si_ligament',
    name: '骶髂关节与腰骶韧带松弛',
    shortName: '骶髂韧带',
    subtitle: '翻身久坐痛、单腿负重臀深痛及产后/劳损性骨盆不稳',
    categoryTag: '骨盆增稳',
    concentrationBadge: '25% 深层高渗',
    summary: '采用 25% 深层高渗分层次强化髂后上棘（PSIS）与骶骨背侧的骶髂后韧带附着点，加固骨盆后环吊索结构。',
    untreatedOutcome: '后方韧带持续松弛牵扯，骨盆负重传导失衡、坐站翻身隐痛迁延。',
    coursePlan: '3–5 次（每 3–4 周 1 次）',
    onsetWindow: '2–3 次后翻身痛减轻',
    guidanceNote: '超声定位 PSIS 与骶骨背侧裂隙，避开坐骨大孔深层神经',
    rehabHighlight: '配合骨盆稳定带过渡及臀中肌、多裂肌核心控制训练',
    curveMappingId: 'si_joint',
  },
  {
    id: 'lumbar_ligament',
    name: '腰椎棘间 / 小关节囊韧带劳损',
    shortName: '腰椎韧带',
    subtitle: '久坐直腰困难、弯腰转身微酸不稳及小关节囊劳损',
    categoryTag: '脊柱稳痛',
    concentrationBadge: '15%–25% 高渗',
    summary: '沿腰椎小关节囊及棘间韧带后柱张力带附着点精准强化，降低脊柱节段微动引发的慢性酸胀牵痛。',
    untreatedOutcome: '后柱韧带松弛使小关节承受过多剪切压力，反复诱发腰痛与保护性肌痉挛。',
    coursePlan: '3–4 次（每 3–4 周 1 次）',
    onsetWindow: '2–3 次后腰部支撑增强',
    guidanceNote: '超声旁正中长轴定位小关节突关节囊外缘及棘间韧带深度',
    rehabHighlight: '循序渐进强化腹横肌与多裂肌脊柱中立位控制',
    curveMappingId: 'facet',
  },
  {
    id: 'plantar_enthesis',
    name: '足底筋膜 / 跟骨止点劳损',
    shortName: '足底止点',
    subtitle: '晨起第一步足跟内侧刺痛、久站行走足底牵痛',
    categoryTag: '止点强化',
    concentrationBadge: '12.5%–15% 高渗',
    summary: '于跟骨内侧结节筋膜止点深浅面微量分点注射，刺激退变变薄的止点胶原增厚重建，避免激素导致脂肪垫萎缩。',
    untreatedOutcome: '反复微撕裂使足底筋膜止点持续退变增厚伴骨刺牵拉疼痛。',
    coursePlan: '2–4 次（每 3–4 周 1 次）',
    onsetWindow: '2 次后晨起第一步缓解',
    guidanceNote: '超声足跟内侧平面内进针避开足底脂肪垫及胫神经分支',
    rehabHighlight: '配合足底筋膜及比目鱼肌牵伸、足内在肌抓地训练',
    curveMappingId: 'plantar_fascia',
  },
];

export const PROLO_INSPECT_LIBRARY: Record<string, InspectContent> = {
  prolo_dextrose_vial: {
    id: 'prolo_dextrose_vial',
    title: '50% 医用葡萄糖原液与稀释液',
    category: '精准配比',
    summary: '将高浓度 50% 无菌葡萄糖按比例与生理盐水及少量局麻药稀释调配，获得针对不同深度的 12.5% / 15% / 25% 高渗溶液。',
  },
  prolo_mix_syringe: {
    id: 'prolo_mix_syringe',
    title: '10 mL 分层调配注射器',
    category: '配比比例',
    summary: '直观展示每支 10 mL 药液中 50% 葡萄糖原液（2.5 / 3.0 / 5.0 mL）与生理盐水/利多卡因（7.5 / 7.0 / 5.0 mL）的精确体积比。',
  },
  prolo_enthesis: {
    id: 'prolo_enthesis',
    title: '韧带/肌腱骨附着点（Enthesis）',
    category: '加固锚点',
    summary: '高渗葡萄糖的核心注射落点：通过激活骨面交界处成纤维细胞，逐次增厚纤维与骨骼的力学锚固。',
  },
  prolo_atfl_lax: {
    id: 'prolo_atfl_lax',
    title: '距腓前韧带（ATFL）松弛段',
    category: '靶向韧带',
    summary: '反复扭伤后呈菲薄松弛状态，负重晃动时难以拉住距骨前移；经多次高渗加固后截面增粗收紧。',
  },
  prolo_osmotic_signal: {
    id: 'prolo_osmotic_signal',
    title: '高渗渗透压梯度信号',
    category: '启动机制',
    summary: '短暂提高局部细胞外渗透压，安全唤醒修复细胞释放 PDGF、TGF-β 等内源胶原合成信号。',
  },
  prolo_fibroblast: {
    id: 'prolo_fibroblast',
    title: '成纤维细胞招募活化',
    category: '细胞合成',
    summary: '迁入松弛韧带与止点缝隙，持续合成并编织新生胶原原纤维。',
  },
  prolo_new_collagen: {
    id: 'prolo_new_collagen',
    title: '新生增厚 I 型胶原束',
    category: '结构收紧',
    summary: '跨越多疗程逐步增粗排列，提升抗拉刚度与外踝关节力学稳定性。',
  },
};

export const PROLO_PATIENT_FAQS: FaqItem[] = [
  {
    id: 'prolo-what',
    tag: '配制成分',
    question: '高渗葡萄糖打的到底是什么？需要抽血吗？含不含激素？',
    answer:
      '不需要抽血，也不含任何激素。诊所现场采用高纯度 50% 医用无菌葡萄糖原液，按治疗部位与生理盐水、少量利多卡因调配至 12.5%、15% 或 25% 精准浓度后在超声引导下注射。',
  },
  {
    id: 'prolo-vs-prp',
    tag: '对比 PRP',
    question: '高渗葡萄糖和 PRP 都是强化修复，什么时候选葡萄糖、什么时候选 PRP？',
    answer:
      '两者都是安全无激素的强化再生方案：高渗葡萄糖（12.5%–25%）性价比较高、免抽血，特别适合外踝不稳、骶髂/腰椎韧带松弛、足底止点及慢性跟腱病等多止点巩固（通常 3–4 次）；PRP 自身生长因子浓度更高，单次生物修复效力更强，适合显著部分撕裂及关节软骨保护。',
  },
  {
    id: 'prolo-sugar',
    tag: '血糖安全',
    question: '高渗葡萄糖含糖量高吗？血糖偏高或糖尿病患者能打吗？',
    answer:
      '单次局部注射总葡萄糖量极微（如 15% 溶液 10 mL 仅含 1.5 g 葡萄糖，不到半颗糖），且主要局限于止点微区代谢，极少引起全身血糖大幅波动；合并糖尿病者只需就诊时告知医生即可稳妥安排。',
  },
  {
    id: 'prolo-nsaids',
    tag: '围注射注意',
    question: '为什么注射后前 2–4 天会有点微酸胀？能吃止痛药吗？',
    answer:
      '前 2–4 天轻度酸胀紧绷说明渗透压信号已成功唤醒成纤维细胞，属预期良性反应；建议术后 1–2 周内避免布洛芬、双氯芬酸、塞来昔布等 NSAIDs 消炎镇痛药，以免削弱胶原增厚加固信号。',
  },
];

export const PROLO_CARE_GUIDELINES: CareGuideline[] = [
  {
    phase: '注射前',
    timing: '前 5–7 天',
    items: [
      '停用非甾体抗炎药（布洛芬、双氯芬酸、塞来昔布等），无需空腹或抽血',
      '治疗当日穿宽松便于暴露踝关节、膝部、跟腱或腰骶的衣物',
    ],
  },
  {
    phase: '唤醒反应期',
    timing: '术后 1–5 天',
    items: [
      '前 2–4 天局部微酸胀感属正常启动反应，48 小时内避免剧烈跑跳',
      '术后 1–2 周继续避开 NSAIDs 类消炎药（如确实明显不适可遵医嘱单用非抗炎镇痛）',
    ],
    warning: '通常每 3–4 周复诊评估一次，完成 3–4 次后韧带收紧最稳固',
  },
  {
    phase: '收紧康复期',
    timing: '第 2 周起',
    items: [
      '随止点耐受力提升，配合对应肌群力量与平衡训练（如提踵、本体感觉与核心稳定）',
    ],
  },
];

export const PROLO_CLINICAL_REFERENCES: ReferenceItem[] = [
  {
    id: 'prolo-ref-guide',
    citation: 'Rabago D et al. Phys Med Rehabil Clin N Am (2016) & Hauser RA et al. Clin Med Insights Arthritis Musculoskelet Disord',
    summary: '总结 12.5%–25% 高渗葡萄糖增生疗法通过渗透压梯度唤醒成纤维细胞与 I 型胶原重排，在慢性外踝不稳、跟腱病、骶髂痛、足底筋膜及腰椎韧带劳损中的临床循证表现。',
  },
  {
    id: 'prolo-ref-tendon',
    citation: 'Ryan M / Yelland MJ et al. Br J Sports Med (2010–2011)',
    summary: '证实超声引导高渗葡萄糖联合离心负荷训练可显著改善慢性跟腱病与末端止点疼痛及超声低回声结构。',
  },
];

export function evaluateProloMetricsAtDay(day: number): {
  phase: HealingPhaseId;
  fibroblastActivity: number;
  tightness: number;
  stability: number;
  phaseTitle: string;
  phaseSubtitle: string;
} {
  const d = Math.max(0, Math.min(365, day));
  const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));

  let fibroblastActivity = 20;
  let tightness = 24;
  let stability = 28;
  let phase: HealingPhaseId = 'activation';
  let phaseTitle = '第一阶段 · 高渗唤醒启动（0–7 天）';
  let phaseSubtitle = '止点建立短暂渗透压梯度，唤醒成纤维细胞迁入并释放内源生长信号（前 2–4 天微酸胀正常）。';

  if (d <= 7) {
    const t = d / 7;
    fibroblastActivity = lerp(20, 74, t);
    tightness = lerp(24, 30, t);
    stability = lerp(28, 34, t);
    phase = 'activation';
  } else if (d <= 45) {
    const t = (d - 7) / 38;
    fibroblastActivity = lerp(74, 82, t);
    tightness = lerp(30, 58, t);
    stability = lerp(34, 60, t);
    phase = 'proliferation';
    phaseTitle = '第二阶段 · 细胞增殖与胶原铺桥（2–6 周）';
    phaseSubtitle = '成纤维细胞围绕松弛止点持续合成胶原原纤维，通常在此窗口期复诊评估并衔接第 2 次加固。';
  } else {
    const t = (d - 45) / 320;
    fibroblastActivity = lerp(82, 42, t);
    tightness = lerp(58, 79, t);
    stability = lerp(60, 78, t);
    phase = 'remodeling';
    phaseTitle = '第三阶段 · 多次叠加增厚与收紧期（2–12 月）';
    phaseSubtitle = '随 3–4 次疗程叠加与康复训练，新生 I 型胶原增粗对齐，ATFL 等松弛韧带建立稳固张力。';
  }

  return {
    phase,
    fibroblastActivity,
    tightness,
    stability,
    phaseTitle,
    phaseSubtitle,
  };
}
