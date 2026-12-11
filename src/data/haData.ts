import type { CareGuideline, FaqItem, IndicationId, InspectContent, ReferenceItem } from './prpData';
import type { HealingPhaseId } from '../model/efficacyModel';

export type HaChapterId = 'ha_procedure' | 'ha_mechanism' | 'ha_indications';

export type HaFormulation = 'linear' | 'crosslinked';

export type HaLayerId = 'viscoelastic' | 'barrier' | 'antiInflam' | 'endogenous';

export type HaIndicationId =
  | 'knee_ia'
  | 'ankle_ia'
  | 'subacromial_bursa'
  | 'trochanteric_bursa'
  | 'peritendinous'
  | 'periligamentous';

export interface HaStageInfo {
  id: 'prefilled' | 'ultrasound' | 'spread';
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

export interface HaMechanismPillarInfo {
  id: HaLayerId;
  badge: string;
  title: string;
  accentColor: string;
  summary: string;
  factors: { name: string; role: string; color: string }[];
}

export interface HaIndicationInfo {
  id: HaIndicationId;
  name: string;
  shortName: string;
  subtitle: string;
  categoryTag: string;
  recommendedHa: HaFormulation;
  summary: string;
  untreatedOutcome: string;
  coursePlan: string;
  onsetWindow: string;
  durationWindow: string;
  guidanceNote: string;
  rehabHighlight: string;
  curveMappingId: IndicationId;
}

export const HA_CHAPTER_META: {
  id: HaChapterId;
  step: number;
  title: string;
  shortTitle: string;
}[] = [
  { id: 'ha_procedure', step: 1, title: '无菌预充与超声定位注射', shortTitle: '1. 注射与流程' },
  { id: 'ha_mechanism', step: 2, title: '润滑缓冲与疗效对比', shortTitle: '2. 作用机制与疗效' },
  { id: 'ha_indications', step: 3, title: '关节与滑囊腱周适用部位', shortTitle: '3. 适用部位' },
];

export const HA_PROCEDURE_STAGES: HaStageInfo[] = [
  {
    id: 'prefilled',
    stepNumber: 1,
    title: '预充无菌透明质酸钠凝胶',
    shortLabel: '预充凝胶',
    tStart: 0,
    tEnd: 0.34,
    tFocus: 0.16,
    durationBadge: '无需抽血',
    summary: '采用高纯度无菌预充凝胶，无需采血离心，按适应部位选用标准线性或交联长效剂型。',
    keyMetrics: [
      { label: '制备方式', value: '预充开封即用' },
      { label: '采血需求', value: '0 mL（免抽血）' },
      { label: '核心质感', value: '高黏弹水凝胶' },
    ],
  },
  {
    id: 'ultrasound',
    stepNumber: 2,
    title: '高频超声定位滑囊 / 间隙',
    shortLabel: '超声定位',
    tStart: 0.34,
    tEnd: 0.68,
    tFocus: 0.52,
    durationBadge: '约 3 分钟',
    summary: '超声实时分辨关节腔、肩峰下滑囊或肌腱周围腱鞘滑动层，避开血管神经且避免刺入肌腱实质。',
    keyMetrics: [
      { label: '引导方式', value: '平面内超声' },
      { label: '安全靶面', value: '滑动腔隙内' },
      { label: '积液处理', value: '先抽液后注药' },
    ],
  },
  {
    id: 'spread',
    stepNumber: 3,
    title: '精准铺展与液体隔离',
    shortLabel: '凝胶铺展',
    tStart: 0.68,
    tEnd: 1.0,
    tFocus: 0.88,
    durationBadge: '门诊 10–15 分钟',
    summary: '随小关节柔和活动，高黏弹性凝胶迅速涂覆软骨与滑动面，建立减震润滑膜与防粘连物理屏障。',
    keyMetrics: [
      { label: '起效窗口', value: '3–7 天渐入' },
      { label: '滑囊隔离', value: '即时液压分离' },
      { label: '门诊耗时', value: '10–15 分钟' },
    ],
  },
];

export const HA_FORMULATIONS: Record<
  HaFormulation,
  { badge: string; title: string; summary: string }
> = {
  linear: {
    badge: '标准线性高分子 HA',
    title: '顺滑铺展 · 滑囊 / 腱周及常规疗程',
    summary: '流动性适中，利于在肩峰下滑囊、外周滑囊及肌腱韧带周围薄层铺展，常采用每周 1 次、共 3–5 次或 1–2 次疗程。',
  },
  crosslinked: {
    badge: '交联高黏弹长效 HA',
    title: '抗压滞留强 · 膝/踝关节腔单次优选',
    summary: '三维网状交联延缓酶解清除，在承重关节腔内停留更久，单次即可提供数月黏弹性减震缓冲。',
  },
};

export const HA_MECHANISM_PILLARS: HaMechanismPillarInfo[] = [
  {
    id: 'viscoelastic',
    badge: '机制 1',
    title: '黏弹性减震弹簧',
    accentColor: '#a78bfa',
    summary: '低速活动时呈润滑液减摩，冲击负重时转为弹性凝胶吸收震荡负荷。',
    factors: [
      { name: '网状大分子链', role: '束缚大量水分子形成弹性垫层', color: '#a78bfa' },
      { name: '峰值减压', role: '缓冲行走跑跳对关节面的瞬时剪切力', color: '#c4b5fd' },
    ],
  },
  {
    id: 'barrier',
    badge: '机制 2',
    title: '滑动面物理隔离',
    accentColor: '#38bdf8',
    summary: '在肩峰下滑囊、肌腱鞘及韧带周围形成顺滑保护膜，减少纤维粘连。',
    factors: [
      { name: '界面水膜', role: '降低软骨、肌腱与周围组织滑动摩擦系数', color: '#38bdf8' },
      { name: '防粘连隔断', role: '阻隔炎性渗出期相邻组织发生纤维粘连', color: '#7dd3fc' },
    ],
  },
  {
    id: 'antiInflam',
    badge: '机制 3',
    title: 'CD44 钝化炎性刺激',
    accentColor: '#10b981',
    summary: '结合滑膜细胞表面 CD44 受体，减少 PGE2 与基质金属蛋白酶释放。',
    factors: [
      { name: 'CD44 信号', role: '下调滑膜炎性渗出与痛觉神经末梢敏化', color: '#10b981' },
      { name: '基质保护', role: '降低 MMPs 对残留软骨与胶原的继发分解', color: '#34d399' },
    ],
  },
  {
    id: 'endogenous',
    badge: '机制 4',
    title: '诱导内源透明质酸',
    accentColor: '#f59e0b',
    summary: '外源代谢后刺激滑膜内衬细胞恢复自身高质量透明质酸合成，延续润滑期。',
    factors: [
      { name: '滑液微环境优化', role: '改善关节液稀薄浑浊状态，延长舒适周期', color: '#f59e0b' },
      { name: '渐进持久缓冲', role: '效应可延续至药物自身半衰期之外', color: '#fde047' },
    ],
  },
];

export const HA_INDICATIONS: HaIndicationInfo[] = [
  {
    id: 'knee_ia',
    name: '膝关节腔内注射（骨关节炎 / 软骨磨损）',
    shortName: '膝关节腔',
    subtitle: '上下楼痛、关节摩擦弹响及干涩僵硬感（K-L I–III 级）',
    categoryTag: '关节腔减震',
    recommendedHa: 'crosslinked',
    summary: '补充因退变稀释的关节滑液黏弹性，若伴关节积液先行超声抽吸再注药，涂覆软骨表面减磨减震。',
    untreatedOutcome: '干磨与高剪切力持续加重软骨表面微裂纹剥脱及滑膜刺激积液。',
    coursePlan: '单针交联 1 次 或 标准线性 3–5 次（每周 1 次）',
    onsetWindow: '1–2 周顺滑感提升',
    durationWindow: '通常维持 3–6 个月',
    guidanceNote: '超声定位髌上囊外侧/前外侧入路，伴积液时先抽液再注入',
    rehabHighlight: '结合股四头肌等长与直腿抬高训练，巩固减震支撑',
    curveMappingId: 'cartilage',
  },
  {
    id: 'ankle_ia',
    name: '踝关节腔内注射（创伤后关节炎 / 撞击）',
    shortName: '踝关节腔',
    subtitle: '反复扭伤后胫距关节前方隐痛、背伸受限',
    categoryTag: '关节腔润滑',
    recommendedHa: 'crosslinked',
    summary: '针对狭窄的胫距关节隙，超声引导由前内或前外侧软点安全注入，降低负重背伸时关节面挤压摩擦。',
    untreatedOutcome: '胫距软骨面在反复起落负荷下继续磨损，背伸卡顿逐年加重。',
    coursePlan: '1–3 次（视剂型间隔 1–2 周）',
    onsetWindow: '1–2 周起屈伸更顺畅',
    durationWindow: '通常维持 3–6 个月',
    guidanceNote: '高频超声避开足背动脉及腓深神经，精准送入胫距关节前隐窝',
    rehabHighlight: '配合腓肠肌拉伸与踝关节背伸松动、本体感觉训练',
    curveMappingId: 'cartilage',
  },
  {
    id: 'subacromial_bursa',
    name: '肩峰下滑囊注射（肩峰下撞击 / 粘连预防）',
    shortName: '肩峰下滑囊',
    subtitle: '抬臂过头（60°–120°痛弧）及夜间侧卧压痛，预防肩周僵硬',
    categoryTag: '肩部滑囊',
    recommendedHa: 'linear',
    summary: '注入肩峰下-三角肌下滑囊腔隙内，机械撑开肩袖顶面与肩峰下缘的滑移空间，显著改善撞击摩擦与冻结倾向。',
    untreatedOutcome: '滑囊反复充血增厚并与冈上肌腱表面发生纤维粘连，逐步限制抬臂角度。',
    coursePlan: '1–3 次（间隔 1–2 周；避免直接注入肌腱实质内）',
    onsetWindow: '3–7 天抬肩摩擦力减轻',
    durationWindow: '维持 2–4 个月黄金康复窗',
    guidanceNote: '超声外侧平面内实时监视针尖停留在肩峰下滑囊亮带间',
    rehabHighlight: '借痛弧缓解黄金期开展肩胛骨下抑与旋转袖稳定训练',
    curveMappingId: 'tendon',
  },
  {
    id: 'trochanteric_bursa',
    name: '外周滑囊注射（股骨大转子 / 鹅足滑囊）',
    shortName: '大转子/外周滑囊',
    subtitle: '髋外侧压痛（侧卧痛）或膝内侧鹅足区摩擦痛',
    categoryTag: '外周滑囊',
    recommendedHa: 'linear',
    summary: '精准注入髂胫束与股骨大转子之间的滑囊滑动面（或鹅足滑囊），减轻肌腱骨突往复滑动的机械挤压，规避激素皮肤色素减退与脂肪萎缩。',
    untreatedOutcome: '滑囊壁持续纤维增厚并形成局部痛性硬结，影响行走及夜间侧卧休息。',
    coursePlan: '1–2 次（间隔 1–2 周）',
    onsetWindow: '3–7 天摩擦压痛下降',
    durationWindow: '通常维持 2–4 个月',
    guidanceNote: '超声定位骨面浅层滑囊低回声隙，液压轻柔分离髂胫束与大转子',
    rehabHighlight: '加强臀中肌力量控制与髂胫束泡沫轴温和松解',
    curveMappingId: 'tendon',
  },
  {
    id: 'peritendinous',
    name: '肌腱周围润滑注射（腱鞘与腱周防粘连）',
    shortName: '肌腱周围',
    subtitle: '跟腱周围炎、肱二头肌长头腱鞘炎及屈肌腱滑动卡顿',
    categoryTag: '腱周滑动',
    recommendedHa: 'linear',
    summary: '严格在肌腱外周的腱周隙（Paratenon）注射，呈液态套袖样包裹肌腱表面，只做滑移隔离不刺穿腱纤维本体。',
    untreatedOutcome: '炎性渗出液机化后形成束缚性纤维粘连带，牵拉发力时产生摩擦痛与弹响。',
    coursePlan: '1–2 次（间隔 1–2 周）',
    onsetWindow: '3–7 天腱周牵拉卡顿缓解',
    durationWindow: '通常维持 2–4 个月',
    guidanceNote: '超声短轴及长轴双切面确认针尖位于腱周膜间隙，均匀水分离铺展',
    rehabHighlight: '配合无痛小幅度滑行训练（Tendon Gliding）巩固防粘连效果',
    curveMappingId: 'tendon',
  },
  {
    id: 'periligamentous',
    name: '韧带周围注射（附着点周围减摩与松解）',
    shortName: '韧带周围',
    subtitle: '外踝韧带/膝副韧带恢复期周围微粘连与局部僵硬牵扯痛',
    categoryTag: '韧带周围',
    recommendedHa: 'linear',
    summary: '沿韧带浅层及与关节囊移行滑动面均匀注药，减轻制动或扭伤恢复后局部软组织微粘连牵扯，助力关节活动度找回。',
    untreatedOutcome: '愈合期局部纤维包膜与韧带周缘粘连变紧，屈伸旋转末端伴随隐约牵扯不适。',
    coursePlan: '1–2 次（常配合康复手法或运动疗法同步开展）',
    onsetWindow: '3–7 天末端紧绷感改善',
    durationWindow: '辅助过渡至完全功能恢复',
    guidanceNote: '超声定位韧带表层筋膜滑动面精准铺展，避开表浅皮神经分支',
    rehabHighlight: '结合关节松动术与多方向稳定性力量强化',
    curveMappingId: 'ligament',
  },
];

export const HA_INSPECT_LIBRARY: Record<string, InspectContent> = {
  ha_syringe: {
    id: 'ha_syringe',
    title: '无菌预充玻璃酸钠凝胶',
    category: '制剂特点',
    summary: '高纯度黏弹性透明质酸钠水凝胶，无需抽血离心，分为标准线性铺展与交联长效减震两类。',
  },
  ha_gel_cushion: {
    id: 'ha_gel_cushion',
    title: '黏弹性凝胶缓冲层',
    category: '减震润滑',
    summary: '在承重与摩擦瞬间吸收剪切冲力，恢复稀薄病变滑液或滑囊缺失的机械缓冲垫作用。',
  },
  ha_polymer_chain: {
    id: 'ha_polymer_chain',
    title: '高分子透明质酸网链',
    category: '分子结构',
    summary: '卷曲纠缠的多糖网状大分子可锁住自身千倍水分，呈非牛顿流体特性保护组织滑动面。',
  },
  ha_bursa_plane: {
    id: 'ha_bursa_plane',
    title: '滑囊 / 腱周滑动腔隙',
    category: '安全靶区',
    summary: '超声精准锁定肩峰下滑囊、大转子滑囊或腱周间隙，不刺入肌腱实质内部，安全液压分离防粘连。',
  },
  ha_cd44_signal: {
    id: 'ha_cd44_signal',
    title: 'CD44 抗炎稳态调节',
    category: '微环境',
    summary: '与滑膜表面 CD44 受体结合后温和抑制疼痛炎症介质，减少软骨或腱周组织进一步刺激。',
  },
  ha_adhesion_band: {
    id: 'ha_adhesion_band',
    title: '未干预纤维粘连索带',
    category: '粘连对照',
    summary: '滑囊或腱周缺乏足够润滑液时，相邻组织间易生长出无弹性的白色纤维粘连带，引起动作卡顿牵痛。',
  },
  ha_cartilage_film: {
    id: 'ha_cartilage_film',
    title: '软骨 / 组织表面水膜',
    category: '表面屏障',
    summary: '沿关节软骨或肌腱表面涂覆形成微观保护膜，降低滑动摩擦系数并减少降解酶侵蚀。',
  },
};

export const HA_PATIENT_FAQS: FaqItem[] = [
  {
    id: 'ha-diff-prp',
    tag: '对比 PRP',
    question: '玻璃酸钠和 PRP 有什么区别？医生如何帮我选？',
    answer:
      '玻璃酸钠主要提供即刻到中期的“机械润滑减震与物理防粘连隔离”（适合关节干磨、肩峰下/大转子滑囊摩擦、腱周或韧带周围僵硬粘连）；PRP 则侧重“启动自身胶原组织修复重塑”（适合部分肌腱/韧带撕裂和希望获得更持久组织改善的患者）。二者也可以由医生评估后分阶段配合使用。',
  },
  {
    id: 'ha-diff-steroid',
    tag: '对比激素',
    question: '为什么肩峰下滑囊或滑囊/腱周有时选玻璃酸钠而不是激素封闭？',
    answer:
      '糖皮质激素消炎极快，但反复注射可能引起肌腱脆性增加或局部皮下脂肪萎缩；玻璃酸钠不含激素，在滑囊和腱周主要起到滑移隔离和减少粘连的作用，更适合需要反复康复活动且注重组织安全性的运动人群。',
  },
  {
    id: 'ha-blood',
    tag: '就诊便捷',
    question: '注射玻璃酸钠需要抽血或空腹吗？',
    answer:
      '不需要抽血，也不需要空腹。使用无菌预充支剂，门诊超声引导下约 10–15 分钟即可完成；若有关节腔明显积液，医生会先行抽吸积液后再精准注入凝胶。',
  },
  {
    id: 'ha-post',
    tag: '术后恢复',
    question: '打完玻璃酸钠后多久能正常走路或做康复？',
    answer:
      '注射后当天即可正常步行，建议 48 小时内避免深蹲、跑跳或过头剧烈发力，让凝胶充分涂覆并平稳停留；48 小时后即可开始轻柔的关节活动与滑行康复训练。',
  },
];

export const HA_CARE_GUIDELINES: CareGuideline[] = [
  {
    phase: '注射前准备',
    timing: '治疗当日',
    items: [
      '无需抽血或空腹，穿宽松便于暴露肩、髋、膝或踝关节的衣物',
      '如关节明显肿胀积液，医生会在超声引导下先行抽取多余积液',
    ],
  },
  {
    phase: '凝胶铺展期',
    timing: '注射后 24–48 小时',
    items: [
      '针眼贴防水敷料 24 小时，避免当日泡澡或桑拿',
      '可进行温和的日常无负重小幅度屈伸（帮助凝胶均匀涂覆），避免深蹲、跑跳及提重',
    ],
    warning: '若出现短暂局部酸胀或微热感，多在 1–2 天内自行消退，可短时冷敷缓解',
  },
  {
    phase: '润滑康复期',
    timing: '第 3 天起',
    items: [
      '趁摩擦力下降与疼痛减轻窗口，逐步强化周围肌力与滑行活动度训练',
      '肩峰下滑囊或腱周注射者按指导开展轻柔滑行（Gliding）防粘连练习',
    ],
  },
];

export const HA_CLINICAL_REFERENCES: ReferenceItem[] = [
  {
    id: 'ha-ref-oa',
    citation: 'Altman R et al. Semin Arthritis Rheum (2015) & Bowman S et al. Clin Transl Med (2018)',
    summary: '阐明关节内透明质酸通过黏弹性减震、结合滑膜 CD44 受体下调炎症酶类（MMPs）以及促进内源 HA 合成改善早期膝/踝骨关节炎症状。',
  },
  {
    id: 'ha-ref-bursa',
    citation: 'Merolla G et al. Muscles Ligaments Tendons J (2013) & Osti L et al. Br Med Bull (2015)',
    summary: '超声引导肩峰下滑囊注射透明质酸钠可有效改善肩峰下撞击征疼痛弧，避免糖皮质激素反复注射带来的肌腱胶原脆化风险。',
  },
  {
    id: 'ha-ref-peritendinous',
    citation: 'Kaux JF et al. / Wu PT et al. J Orthop Res & Am J Sports Med',
    summary: '腱周间隙与韧带周围给予透明质酸钠可形成物理抗粘连隔离水膜，减少肌腱与周围腱鞘的异常摩擦和粘连形成，助力运动康复滑行训练。',
  },
];

export function evaluateHaMetricsAtDay(day: number): {
  phase: HealingPhaseId;
  lubrication: number;
  irritation: number;
  cushionSupport: number;
  phaseTitle: string;
  phaseSubtitle: string;
} {
  const clamped = Math.max(0, Math.min(365, day));
  const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));

  let lubrication = 72;
  let irritation = 62;
  let cushionSupport = 70;
  let phase: HealingPhaseId = 'activation';
  let phaseTitle = '第一阶段 · 即刻涂覆与缓冲（0–7 天）';
  let phaseSubtitle = '高黏弹凝胶铺展于软骨及滑囊/腱周间隙，快速减少干磨碰撞与摩擦刺激。';

  if (clamped <= 7) {
    const t = clamped / 7;
    lubrication = lerp(52, 86, t);
    irritation = lerp(68, 42, t);
    cushionSupport = lerp(60, 88, t);
    phase = 'activation';
  } else if (clamped <= 45) {
    const t = (clamped - 7) / 38;
    lubrication = lerp(86, 84, t);
    irritation = lerp(42, 30, t);
    cushionSupport = lerp(88, 78, t);
    phase = 'proliferation';
    phaseTitle = '第二阶段 · 滑膜稳态与防粘连期（2–6 周）';
    phaseSubtitle = '经 CD44 通路温和钝化滑膜渗出并诱导内源滑液分泌，为康复训练打开无卡顿窗口。';
  } else {
    const t = (clamped - 45) / 320;
    lubrication = lerp(84, 56, t);
    irritation = lerp(30, 44, t);
    cushionSupport = lerp(78, 48, t);
    phase = 'remodeling';
    phaseTitle = '第三阶段 · 巩固维持与慢代谢期（2–12 月）';
    phaseSubtitle = '外源凝胶逐步温和降解；标准疗程通常维持 3–6 个月以上，需结合肌力康复减少复发。';
  }

  return {
    phase,
    lubrication,
    irritation,
    cushionSupport,
    phaseTitle,
    phaseSubtitle,
  };
}
