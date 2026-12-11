export type ChapterId = 'preparation' | 'mechanism' | 'indications';

export type PrpFormulation = 'lp' | 'lr';

export type IndicationId =
  | 'ligament'
  | 'tendon'
  | 'muscle'
  | 'cartilage'
  | 'meniscus'
  | 'plantar_fascia'
  | 'patellar_tendon'
  | 'facet'
  | 'si_joint';

export type MechanismLayerId = 'platelets' | 'growthFactors' | 'antiInflammatory' | 'scaffold';

export interface PrepStageInfo {
  id: 'draw' | 'centrifuge' | 'extract' | 'inject';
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

export interface CentrifugalLayerInfo {
  id: 'ppp' | 'prp' | 'rbc';
  name: string;
  density: string;
  color: string;
  note: string;
}

export interface MechanismPillarInfo {
  id: MechanismLayerId;
  badge: string;
  title: string;
  accentColor: string;
  summary: string;
  factors: {
    name: string;
    role: string;
    color: string;
  }[];
}

export interface IndicationInfo {
  id: IndicationId;
  name: string;
  shortName: string;
  subtitle: string;
  categoryTag: string;
  recommendedPrp: PrpFormulation;
  summary: string;
  untreatedOutcome: string;
  coursePlan: string;
  onsetWindow: string;
  peakWindow: string;
  responseRange: string;
  guidanceNote: string;
  rehabHighlight: string;
}

export interface InspectContent {
  id: string;
  title: string;
  category: string;
  summary: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  tag: string;
}

export interface CareGuideline {
  phase: string;
  timing: string;
  items: string[];
  warning?: string;
}

export interface ReferenceItem {
  id: string;
  citation: string;
  summary: string;
}

export const CHAPTER_META: {
  id: ChapterId;
  step: number;
  title: string;
  shortTitle: string;
}[] = [
  { id: 'preparation', step: 1, title: '制备与超声引导', shortTitle: '1. 制备与注射' },
  { id: 'mechanism', step: 2, title: '修复机制与疗效曲线', shortTitle: '2. 修复机制与疗效' },
  { id: 'indications', step: 3, title: '临床适用部位', shortTitle: '3. 适用部位' },
];

export const PREP_STAGES: PrepStageInfo[] = [
  {
    id: 'draw',
    stepNumber: 1,
    title: '静脉采血',
    shortLabel: '静脉采血',
    tStart: 0,
    tEnd: 0.25,
    tFocus: 0.12,
    durationBadge: '约 2 分钟',
    summary: '抽取自体静脉血 15–60 mL，加入抗凝保护液维持血小板静息状态。',
    keyMetrics: [
      { label: '采血量', value: '15–60 mL' },
      { label: '来源', value: '100% 自体' },
      { label: '状态', value: '静息防凝' },
    ],
  },
  {
    id: 'centrifuge',
    stepNumber: 2,
    title: '密度梯度离心',
    shortLabel: '密度离心',
    tStart: 0.25,
    tEnd: 0.52,
    tFocus: 0.4,
    durationBadge: '约 8–12 分钟',
    summary: '按血细胞比重离心分层，将血小板在中层浓缩至基线 3–5 倍。',
    keyMetrics: [
      { label: '浓缩倍数', value: '3–5× 基线' },
      { label: '离心耗时', value: '8–12 分钟' },
      { label: '富集层', value: '中层 PRP' },
    ],
  },
  {
    id: 'extract',
    stepNumber: 3,
    title: '无菌分层提取',
    shortLabel: '分层提取',
    tStart: 0.52,
    tEnd: 0.75,
    tFocus: 0.64,
    durationBadge: '约 2 分钟',
    summary: '避开易诱发刺激的底层红细胞，按部位抽取 3–6 mL LP-PRP 或 LR-PRP。',
    keyMetrics: [
      { label: '注射剂量', value: '3–6 mL' },
      { label: '红细胞去除', value: '> 99%' },
      { label: '配方分型', value: 'LP / LR' },
    ],
  },
  {
    id: 'inject',
    stepNumber: 4,
    title: '实时超声引导注射',
    shortLabel: '超声引导',
    tStart: 0.75,
    tEnd: 1.0,
    tFocus: 0.9,
    durationBadge: '约 5–10 分钟',
    summary: '肌骨超声平面内实时显像，避开血管神经束，将针尖精准送达部分撕裂病灶内。',
    keyMetrics: [
      { label: '定位方式', value: '平面内超声' },
      { label: '避让结构', value: '血管 / 神经' },
      { label: '门诊耗时', value: '30–40 分钟' },
    ],
  },
];

export const CENTRIFUGAL_LAYERS: CentrifugalLayerInfo[] = [
  {
    id: 'ppp',
    name: '上层 · 贫血小板血浆 (PPP)',
    density: '1.028 g/mL',
    color: '#fef08a',
    note: '血浆上清层，血小板含量低，仅按需保留少量调节体积。',
  },
  {
    id: 'prp',
    name: '中层 · 富血小板浓缩层 (PRP)',
    density: '1.055–1.077 g/mL',
    color: '#f59e0b',
    note: '治疗浓缩层，富集 3–5 倍静息态血小板与内源性修复因子。',
  },
  {
    id: 'rbc',
    name: '底层 · 红细胞层 (RBC)',
    density: '1.095 g/mL',
    color: '#dc2626',
    note: '提取时舍弃，避免红细胞与游离铁离子引起局部滑膜刺激。',
  },
];

export const PRP_FORMULATIONS: Record<
  PrpFormulation,
  {
    badge: string;
    title: string;
    summary: string;
  }
> = {
  lp: {
    badge: 'LP-PRP（贫白细胞型）',
    title: '低刺激抗炎 · 关节软骨及脊柱优选',
    summary: '去除大部分中性粒细胞，减少注射后局部胀痛，适用于关节软骨、脊柱小关节、骶髂关节及急性肌腱/韧带损伤。',
  },
  lr: {
    badge: 'LR-PRP（富白细胞型）',
    title: '促重塑反应 · 部分慢性肌腱病可选',
    summary: '保留一定比例白细胞，早期局部反应相对明显，临床多用于部分慢性顽固性肌腱末端病。',
  },
};

export const MECHANISM_PILLARS: MechanismPillarInfo[] = [
  {
    id: 'platelets',
    badge: '阶段 1',
    title: '血小板激活与脱颗粒',
    accentColor: '#fbbf24',
    summary: '血小板接触部分撕裂的胶原纤维后激活变形，释放 α-颗粒内储存的修复蛋白。',
    factors: [
      { name: 'α-颗粒释放', role: '约 10 分钟内快速释放约 70% 活性蛋白', color: '#fbbf24' },
      { name: '部分损伤黏附', role: '附着于断裂纤维端面并募集周边细胞', color: '#f59e0b' },
    ],
  },
  {
    id: 'growthFactors',
    badge: '阶段 2',
    title: '内源性生长因子信号',
    accentColor: '#38bdf8',
    summary: '促进局部微血管再生与修复细胞增殖，弥补肌腱、韧带与软骨乏血供的修复短板。',
    factors: [
      { name: 'PDGF / IGF-1', role: '趋化间充质细胞与成纤维细胞向裂隙迁移', color: '#fbbf24' },
      { name: 'TGF-β', role: '促进 I 型及 III 型胶原有序合成', color: '#38bdf8' },
      { name: 'VEGF', role: '促进缺血微区新生毛细血管长入', color: '#fb7185' },
    ],
  },
  {
    id: 'antiInflammatory',
    badge: '阶段 3',
    title: '抗炎调节与基质保护',
    accentColor: '#10b981',
    summary: '抑制持续性破坏炎症，促使巨噬细胞由促炎态转向修复态，保护残留健康组织。',
    factors: [
      { name: 'IL-1ra', role: '拮抗 IL-1β 与 TNF-α 介导的炎症疼痛信号', color: '#10b981' },
      { name: 'TIMPs', role: '抑制金属蛋白酶（MMPs）对胶原与软骨的分解', color: '#34d399' },
    ],
  },
  {
    id: 'scaffold',
    badge: '阶段 4',
    title: '三维纤维蛋白支架与缓释',
    accentColor: '#f59e0b',
    summary: '纤维蛋白原聚合成三维网架填补部分裂隙，并维持 7–14 天的生长因子缓释。',
    factors: [
      { name: '3D 纤维蛋白网', role: '桥接部分撕裂纤维端，引导细胞有序爬行', color: '#f59e0b' },
      { name: '7–14 天缓释', role: '减少因子快速流失，维持稳定再生微环境', color: '#fde047' },
    ],
  },
];

export const INDICATIONS: IndicationInfo[] = [
  {
    id: 'ligament',
    name: '韧带损伤（距腓前韧带 ATFL / MCL）',
    shortName: '韧带损伤',
    subtitle: '踝外侧韧带、膝内侧副韧带 I–II 度部分损伤',
    categoryTag: '稳定结构',
    recommendedPrp: 'lp',
    summary: '针对未完全断裂的韧带部分撕裂，超声引导沿裂隙注药，促进有序胶原桥接与关节稳定性恢复。',
    untreatedOutcome: '未干预：裂隙多以紊乱纤维瘢痕愈合，关节松弛与反复扭伤风险增加。',
    coursePlan: '1–2 次（间隔 2–4 周；完全断裂伴明显不稳需评估手术）',
    onsetWindow: '2–4 周痛肿减轻',
    peakWindow: '6–12 周稳定性恢复',
    responseRange: '部分损伤改善率约 70%–85%',
    guidanceNote: '超声定位韧带起止点及局部裂隙面注药',
    rehabHighlight: '配合支具保护 1–2 周，第 3 周起加入本体感觉与平衡训练',
  },
  {
    id: 'tendon',
    name: '肌腱损伤（跟腱病 / 部分撕裂）',
    shortName: '肌腱损伤',
    subtitle: '跟腱炎/部分撕裂、肱骨外上髁炎、肩袖部分撕裂',
    categoryTag: '肌腱重塑',
    recommendedPrp: 'lr',
    summary: '改善慢性退变肌腱乏血供微环境，促进平行 I 型胶原合成，规避糖皮质激素反复注射带来的脆断风险。',
    untreatedOutcome: '未干预：易遗留增厚质硬的退变瘢痕结节，局部微裂隙反复疼痛迁延。',
    coursePlan: '1–3 次（间隔 2–4 周）',
    onsetWindow: '3–6 周活动痛改善',
    peakWindow: '3–6 个月结构重塑',
    responseRange: '6 个月以上缓解率约 70%–82%',
    guidanceNote: '超声动态探查低回声变性区与裂隙，扇形注入',
    rehabHighlight: '第 2–3 周起须配合渐进式离心负荷训练以引导胶原排列',
  },
  {
    id: 'muscle',
    name: '肌肉拉伤（股直肌肌腱移行区）',
    shortName: '肌肉拉伤',
    subtitle: '股直肌、腘绳肌、腓肠肌 I–II 度拉伤',
    categoryTag: '肌纤维愈合',
    recommendedPrp: 'lp',
    summary: '在血肿积液处理后注入 LP-PRP，协助肌卫星细胞修复与肌纤维连续性重建，减少刚性肌内瘢痕。',
    untreatedOutcome: '未干预：局部易形成无弹性的灰白纤维瘢痕带，冲刺发力时极易同一部位再拉伤。',
    coursePlan: '通常 1 次（较大裂隙可 2 周后评估补充）',
    onsetWindow: '1–2 周牵拉痛缓解',
    peakWindow: '4–8 周发力弹性恢复',
    responseRange: '有助于改善肌纤维愈合质量并缩短受限期',
    guidanceNote: '超声确认无残余血肿或先行抽吸后注入肌束裂隙',
    rehabHighlight: '制动 48–72 小时后，渐进过渡至无痛等长及离心肌力训练',
  },
  {
    id: 'cartilage',
    name: '关节软骨损伤 / 早中期骨关节炎',
    shortName: '软骨/关节炎',
    subtitle: '股骨髁与胫骨平台关节面透明软骨磨损（K-L I–III 级）',
    categoryTag: '软骨表面',
    recommendedPrp: 'lp',
    summary: '下调关节腔内炎性分解酶（IL-1β/MMPs），抑制滑膜渗出并保护表面透明软骨细胞微环境，延缓磨损进展。',
    untreatedOutcome: '未干预：软骨缺乏血管与自愈能力，缺损边缘持续剥脱扩展、伴滑膜慢性炎症。',
    coursePlan: '2–3 次（间隔 2–3 周）',
    onsetWindow: '2–4 周上下楼痛减轻',
    peakWindow: '3–6 个月达峰，维持 6–12 月',
    responseRange: '早中期膝骨关节炎改善率约 65%–80%',
    guidanceNote: '超声引导精准入腔；若伴关节积液需先抽吸再注药',
    rehabHighlight: '联合股四头肌及臀肌力量强化，减少关节面冲击负荷',
  },
  {
    id: 'meniscus',
    name: '半月板损伤（红白区部分撕裂）',
    shortName: '半月板损伤',
    subtitle: '内/外侧半月板红白交界区层裂或退变性部分撕裂',
    categoryTag: '纤维软骨',
    recommendedPrp: 'lp',
    summary: '在超声定位下将高浓度 PRP 精准送达血供相对丰富的外周红区与红白交界撕裂隙，促进纤维软骨愈合并减轻关节交锁刺激。',
    untreatedOutcome: '未干预：白区及红白区撕裂缺乏足够血运自愈，裂隙易随屈伸旋转继续扩大。',
    coursePlan: '1–2 次（间隔 2–3 周；桶柄样交锁撕裂仍需关节镜处理）',
    onsetWindow: '2–4 周关节线压痛减轻',
    peakWindow: '6–12 周深蹲旋转痛改善',
    responseRange: '红白区稳定型撕裂保守改善率约 65%–78%',
    guidanceNote: '高频超声定位半月板外周关节隙及囊周裂隙精确给药',
    rehabHighlight: '2 周内避免深蹲扭转，加强股内侧肌与腘绳肌动态稳定保护',
  },
  {
    id: 'plantar_fascia',
    name: '足底筋膜炎（跟骨止点退变）',
    shortName: '足底筋膜炎',
    subtitle: '跟骨内侧结节止点顽固性晨起第一步刺痛',
    categoryTag: '筋膜止点',
    recommendedPrp: 'lp',
    summary: '针对足底筋膜跟骨止点微撕裂与黏液样变性，超声引导单点精准注射，促进筋膜纤维重塑，避免激素导致的足底脂肪垫萎缩。',
    untreatedOutcome: '未干预：止点持续退变增厚伴钙化牵拉，形成慢性瘢痕增生与顽固性跟痛。',
    coursePlan: '1–2 次（间隔 3–4 周）',
    onsetWindow: '2–4 周晨起刺痛缓解',
    peakWindow: '6–12 周长距离行走耐受提升',
    responseRange: '慢性顽固病例中长期缓解率约 72%–84%',
    guidanceNote: '超声经足跟内侧平面内进针，避开足底脂肪垫及胫神经分支',
    rehabHighlight: '配合小腿三头肌及足底筋膜牵伸、足弓支撑鞋垫',
  },
  {
    id: 'patellar_tendon',
    name: '髌腱末端病 / 跳跃膝',
    shortName: '髌腱/跳跃膝',
    subtitle: '髌骨下极深层止点微撕裂与弹跳落地痛',
    categoryTag: '伸膝止点',
    recommendedPrp: 'lp',
    summary: '超声精准注入髌骨下极深面退变裂隙与腱周滑囊区，改善乏血区基质修复并配合重负荷离心训练恢复弹跳能力。',
    untreatedOutcome: '未干预：髌骨下极持续胶原退变与瘢痕化，发力起跳痛长期限制运动表现。',
    coursePlan: '1–2 次（间隔 3–4 周）',
    onsetWindow: '3–5 周上下楼痛减轻',
    peakWindow: '2–4 个月弹跳负荷恢复',
    responseRange: '配合离心训练有效率约 70%–82%',
    guidanceNote: '超声定位髌骨下极低回声区精准送药，避开髌下脂肪垫深层盲穿',
    rehabHighlight: '第 2 周起渐进开展斜板单腿离心深蹲（Decline Squat）',
  },
  {
    id: 'facet',
    name: '脊柱小关节疼痛（腰椎 L4–L5 关节突）',
    shortName: '脊柱小关节',
    subtitle: '腰椎小关节骨关节炎、后伸加重性腰背痛',
    categoryTag: '中轴稳痛',
    recommendedPrp: 'lp',
    summary: '针对腰椎小关节囊滑膜炎与退变，精准注入小剂量 LP-PRP 平息关节内炎症并加固关节囊，降低脊神经后内侧支激惹。',
    untreatedOutcome: '未干预：关节囊滑膜慢性炎症持续刺激神经末梢，导致反复后仰腰痛与关节僵硬。',
    coursePlan: '1–2 次（间隔 3–4 周）',
    onsetWindow: '2–4 周晨僵与后仰痛改善',
    peakWindow: '2–4 个月耐受力提升',
    responseRange: '6 个月持续缓解率约 65%–78%',
    guidanceNote: '超声旁正中轴位/矢状位定位关节突裂隙，单节段约 1–2 mL',
    rehabHighlight: '2 周起强化多裂肌与腹横肌核心稳定性，避免反复过伸扭转',
  },
  {
    id: 'si_joint',
    name: '骶髂关节疼痛（骨盆关节与后方韧带）',
    shortName: '骶髂关节痛',
    subtitle: '单侧臀深部痛、负重与翻身痛及骶髂韧带劳损',
    categoryTag: '骨盆稳定',
    recommendedPrp: 'lp',
    summary: '同时覆盖骶髂关节下 1/3 滑膜腔与后方骶髂韧带复合体，既缓解关节内炎症，又增强骨盆后环韧带稳定性。',
    untreatedOutcome: '未干预：关节面滑膜炎伴后方韧带松弛瘢痕化，负重或翻身时骨盆传导痛反复发作。',
    coursePlan: '1–3 次（间隔 3–4 周）',
    onsetWindow: '2–4 周翻身与久坐痛减轻',
    peakWindow: '2–5 个月负重稳定感增强',
    responseRange: '中长期稳痛率约 70%–80%',
    guidanceNote: '超声定位 PSIS 与骶骨背侧裂隙，分层次兼顾关节隙与韧带',
    rehabHighlight: '2 周内避免单腿跳跃冲刺，配合臀中肌与核心控制训练',
  },
];

export const INSPECT_LIBRARY: Record<string, InspectContent> = {
  vacutainer: {
    id: 'vacutainer',
    title: '无菌抗凝采血管',
    category: '制备器材',
    summary: '含 ACD-A 抗凝剂，采集与离心期间保持血小板静息状态。',
  },
  centrifuge_rotor: {
    id: 'centrifuge_rotor',
    title: '密度梯度离心系统',
    category: '分离核心',
    summary: '按血细胞比重差异自动分层，无需添加外源药物。',
  },
  prp_layer: {
    id: 'prp_layer',
    title: '中层 PRP 浓缩层',
    category: '活性层',
    summary: '富集 3–5 倍基线浓度血小板，作为实际注射提取层。',
  },
  rbc_layer: {
    id: 'rbc_layer',
    title: '底层红细胞层（弃去）',
    category: '分离弃去层',
    summary: '密度最高沉降于管底，制备时舍弃以减少注射后局部刺激。',
  },
  ppp_layer: {
    id: 'ppp_layer',
    title: '上层贫血小板血浆 (PPP)',
    category: '上清层',
    summary: '血小板浓度低于基线，仅保留少量用于调控终体积。',
  },
  ultrasound_probe: {
    id: 'ultrasound_probe',
    title: '高频线阵超声探头',
    category: '实时引导',
    summary: '实时显示皮肤、肌腱裂隙、骨面及周围血管神经，保证平面内安全进针。',
  },
  neurovascular_bundle: {
    id: 'neurovascular_bundle',
    title: '周围血管神经束（主动避让）',
    category: '安全边界',
    summary: '超声多普勒可清晰识别动脉/静脉与神经走形，进针路径全程安全绕行。',
  },
  activated_platelet: {
    id: 'activated_platelet',
    title: '激活态血小板',
    category: '修复起点',
    summary: '接触受损胶原后伸出伪足并释放 α-颗粒中的生长与抗炎因子。',
  },
  growth_factors_cluster: {
    id: 'growth_factors_cluster',
    title: '生长因子信号群',
    category: '组织再生',
    summary: '包含 PDGF、TGF-β、VEGF、IGF-1，协同促进细胞招募、胶原合成与微血管生成。',
  },
  anti_inflammatory_shield: {
    id: 'anti_inflammatory_shield',
    title: '抗炎调节因子 (IL-1ra / TIMPs)',
    category: '炎症调节',
    summary: '抑制促炎因子与基质分解酶，平息局部破坏性慢性炎症。',
  },
  fibrin_scaffold: {
    id: 'fibrin_scaffold',
    title: '三维纤维蛋白生物支架',
    category: '桥接缓释',
    summary: '交联填补部分撕裂间隙，并在 7–14 天内持续缓释生长因子。',
  },
  target_lesion: {
    id: 'target_lesion',
    title: '部分损伤靶区',
    category: '治疗靶点',
    summary: '纤维部分连续性中断或退变变性区，是超声引导注射的精准落点。',
  },
  nerve_branch: {
    id: 'nerve_branch',
    title: '脊神经后内侧支',
    category: '疼痛传导',
    summary: '紧邻小关节囊；关节内炎症缓解与囊壁稳定后，神经末梢刺激随之降低。',
  },
  tenocyte: {
    id: 'tenocyte',
    title: '肌腱细胞（成纤维迁移）',
    category: '细胞修复',
    summary: '沿纤维蛋白支架向微裂隙迁移，持续合成新生胶原纤维。',
  },
  collagen_microfibril: {
    id: 'collagen_microfibril',
    title: '新生 I 型胶原纤维束',
    category: '结构重塑',
    summary: '随时间与力学负荷沿受力轴线致密重排，恢复肌腱原有波浪状弹性与抗拉强度。',
  },
};

export const PATIENT_FAQS: FaqItem[] = [
  {
    id: 'safety',
    tag: '安全性',
    question: 'PRP 是否安全？与传统激素封闭有何不同？',
    answer:
      'PRP 100% 来源于患者自身静脉血，无排异风险且不含糖皮质激素。激素虽起效迅速但反复使用可能影响肌腱强度或软骨代谢；PRP 侧重于局部抗炎稳态与部分损伤组织的结构重塑。',
  },
  {
    id: 'soreness',
    tag: '术后反应',
    question: '注射后前 2–5 天局部微酸胀是否正常？',
    answer:
      '属于常见的生物学激活反应。血小板释放修复信号后局部会出现轻度充血和细胞募集，多在 3–5 天内自行消退，可通过局部冷敷缓解。',
  },
  {
    id: 'nsaids',
    tag: '用药注意',
    question: '为何围注射期需避免布洛芬、塞来昔布等消炎止痛药？',
    answer:
      '非甾体抗炎药（NSAIDs）会抑制血小板聚集与生长因子脱颗粒，减弱治疗启动信号。建议注射前 5–7 天及注射后 1–2 周内停用此类药物。',
  },
  {
    id: 'boundaries',
    tag: '适应边界',
    question: '所有肌腱或关节损伤都适合单独做 PRP 吗？',
    answer:
      '并非所有情况。PRP 主要适用于部分撕裂、慢性肌腱病、早中期软骨退变及小关节/骶髂关节源性疼痛。若已发生肌腱或韧带完全断裂回缩、严重机械不稳或终末期重度骨关节炎，仍需结合手术或其它综合方案评估。',
  },
];

export const CARE_GUIDELINES: CareGuideline[] = [
  {
    phase: '注射前',
    timing: '前 5–7 天',
    items: [
      '停用非甾体抗炎药（布洛芬、双氯芬酸、洛索洛芬、塞来昔布等）',
      '治疗当日正常进食清淡饮食并适当饮水',
    ],
  },
  {
    phase: '激活期',
    timing: '注射后 1–5 天',
    items: [
      '前 48 小时相对休息，避免剧烈跑跳、热敷或按揉针眼区',
      '如局部轻度酸胀，可间断冷敷每次 15 分钟',
    ],
    warning: '注射后 1–2 周内继续停用 NSAIDs 类消炎镇痛药',
  },
  {
    phase: '重塑期',
    timing: '第 2 周起',
    items: [
      '随疼痛缓解逐步在康复指导下开展针对性肌力与离心负荷训练',
      '循序渐进的力学刺激有助于新生胶原沿受力方向整齐排列',
    ],
  },
];

export const CLINICAL_REFERENCES: ReferenceItem[] = [
  {
    id: 'ref-oa',
    citation: 'Bennell KL et al. JAMA (2021) & Belk JW et al. AJSM (2021–2023)',
    summary: '针对早中期膝骨关节炎的多项临床试验与 Meta 分析表明，LP-PRP 在 6–12 个月症状与功能评分维持上优于透明质酸与糖皮质激素。',
  },
  {
    id: 'ref-tendon',
    citation: 'Fitzpatrick J et al. Am J Sports Med (2017)',
    summary: '慢性肌腱病对照研究显示糖皮质激素常在 6–12 周后效果衰减，而 PRP 组在 6–24 个月保持持续结构与疼痛改善。',
  },
  {
    id: 'ref-spine',
    citation: 'Wu J et al. Pain Physician (2017) & Singla V et al. Pain Practice (2017)',
    summary: '腰椎小关节与骶髂关节 RCT 研究提示，超声/影像引导 PRP 注射在 3–6 个月后的疼痛持续缓解率显著优于激素对照组。',
  },
  {
    id: 'ref-biology',
    citation: 'Everts PA et al. Int J Mol Sci (2020)',
    summary: '阐明血小板 α-颗粒释放动力学、IL-1ra/TIMPs 抗炎通路、纤维蛋白三维支架 7–14 天缓释机制及 LP/LR-PRP 分型依据。',
  },
];
