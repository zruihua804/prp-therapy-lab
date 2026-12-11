import type { CareGuideline, FaqItem, IndicationId, InspectContent, ReferenceItem } from './prpData';

export type ProloChapterId = 'prolo_lab' | 'prolo_sites';

export type ProloMode = 'hypertonic' | 'pit5';

export type ProloSiteId =
  | 'ankle_laxity'
  | 'si_ligament'
  | 'knee_mcl'
  | 'lumbar_ligament'
  | 'plantar_enthesis'
  | 'pit_nerve';

export interface ProloSessionMilestone {
  index: number;
  progress: number;
  shortLabel: string;
  title: string;
  summary: string;
  mappedDay: number;
}

export interface ProloSiteInfo {
  id: ProloSiteId;
  name: string;
  shortName: string;
  subtitle: string;
  categoryTag: string;
  concentrationBadge: string;
  mode: ProloMode;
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
  { id: 'prolo_lab', step: 1, title: '高渗加固与 5% 神经水分离原理', shortTitle: '1. 增生加固原理' },
  { id: 'prolo_sites', step: 2, title: '骨科康复常见治疗部位', shortTitle: '2. 常见治疗部位' },
];

export const PROLO_MODES: Record<
  ProloMode,
  { label: string; concentration: string; subtitle: string }
> = {
  hypertonic: {
    label: '12.5%–25% 高渗加固',
    concentration: '12.5%–25% 高渗',
    subtitle: '精准多点注入韧带/肌腱骨附着点（Enthesis），借短暂渗透压梯度唤醒成纤维细胞合成新胶原，逐次收紧松弛韧带。',
  },
  pit5: {
    label: '5% 神经水分离',
    concentration: '5% 等渗水分离',
    subtitle: '贴近浅表皮神经外周（不刺入神经内）行筋膜水分离，物理松解卡压并下调 TRPV1 神经源性痛觉放电。',
  },
};

export const PROLO_SESSIONS: ProloSessionMilestone[] = [
  {
    index: 0,
    progress: 0.0,
    shortLabel: '未治疗',
    title: '韧带松弛 · 微不稳基线态',
    summary: '长期牵拉或陈旧扭伤导致胶原变细松弛，受应力时骨间微晃动增大、止点牵扯痛。',
    mappedDay: 0,
  },
  {
    index: 1,
    progress: 0.25,
    shortLabel: '第1次',
    title: '第 1 次 · 渗透信号唤醒启动',
    summary: '多点止点注药建立高渗梯度，前 2–4 天轻度酸胀唤醒局部成纤维细胞向附着点聚集。',
    mappedDay: 14,
  },
  {
    index: 2,
    progress: 0.5,
    shortLabel: '第2次',
    title: '第 2 次 · 新生胶原叠加铺桥',
    summary: '第 1 轮新生 III 型胶原开始交联，第 2 次叠加刺激增厚腱骨结合部，异常晃动明显下降。',
    mappedDay: 42,
  },
  {
    index: 3,
    progress: 0.75,
    shortLabel: '第3次',
    title: '第 3 次 · 韧带收紧结构稳固',
    summary: '多层胶原沿力学方向持续重排并转化 I 型纤维，临床常见 3 次左右建立稳定力学张力。',
    mappedDay: 75,
  },
  {
    index: 4,
    progress: 1.0,
    shortLabel: '第4次',
    title: '第 4 次 · 远期止点加厚稳态',
    summary: '韧带截面增厚与骨附着锚固趋于稳固，运动负重与转向稳定感持久提升。',
    mappedDay: 120,
  },
];

export const PROLO_SITES: ProloSiteInfo[] = [
  {
    id: 'ankle_laxity',
    name: '慢性踝外侧松弛（ATFL / CFL 反复崴脚）',
    shortName: '踝外侧松弛',
    subtitle: '扭伤后遗留外踝不稳、“打软脚”及前外侧压痛',
    categoryTag: '关节增稳',
    concentrationBadge: '15% 高渗加固',
    mode: 'hypertonic',
    summary: '沿距腓前韧带（ATFL）及跟腓韧带（CFL）的腓骨远端与距骨止点多点注射，促进胶原增厚收紧外踝松弛。',
    untreatedOutcome: '松弛韧带难以自行缩紧，踩不平路面易反复习惯性崴脚并逐步累及踝关节软骨。',
    coursePlan: '3–4 次（每 3–4 周 1 次，配合平衡训练）',
    onsetWindow: '2–3 次后稳定感明显',
    guidanceNote: '超声定位外踝前缘与距骨颈止点微米级精准注药',
    rehabHighlight: '配合提踵、单腿平衡垫与腓骨肌外翻抗阻巩固稳定',
    curveMappingId: 'ligament',
  },
  {
    id: 'si_ligament',
    name: '骶髂关节与腰骶韧带松弛（骨盆后环痛）',
    shortName: '骶髂韧带',
    subtitle: '翻身久坐痛、单腿负重臀深痛及产后/劳损性骨盆不稳',
    categoryTag: '骨盆增稳',
    concentrationBadge: '15%–20% 高渗',
    mode: 'hypertonic',
    summary: '分层次覆盖髂后上棘（PSIS）及骶骨背侧的骶髂后长/短韧带附着点，加固骨盆后环吊索结构。',
    untreatedOutcome: '后方韧带持续松弛牵扯，骨盆传导负荷失衡，坐站转换与翻身隐痛迁延。',
    coursePlan: '3–5 次（每 3–4 周 1 次）',
    onsetWindow: '2–3 次后翻身痛减轻',
    guidanceNote: '超声扫查 PSIS 与骶骨背侧外缘裂隙，避开坐骨大孔深层神经',
    rehabHighlight: '联合骨盆稳定带过渡及臀中肌、多裂肌核心控制',
    curveMappingId: 'si_joint',
  },
  {
    id: 'knee_mcl',
    name: '膝内侧副韧带 / 鹅足止点劳损',
    shortName: '膝内侧副韧带',
    subtitle: '股骨内上髁压痛、屈膝内翻外翻牵扯不适',
    categoryTag: '膝周加固',
    concentrationBadge: '15% 高渗加固',
    mode: 'hypertonic',
    summary: '针对未完全断裂的 MCL 股骨/胫骨止点或鹅足止点慢性松弛牵扯，逐次增厚纤维附着强度。',
    untreatedOutcome: '内侧稳定结构长期微拉伤愈合不良，转向切步时膝内侧反复酸痛。',
    coursePlan: '2–4 次（每 3–4 周 1 次）',
    onsetWindow: '2 次左右牵扯痛改善',
    guidanceNote: '超声纵轴扫查股骨内上髁及胫骨内侧浅深层附着点',
    rehabHighlight: '配合股四头肌内侧头及腘绳肌协同稳定性训练',
    curveMappingId: 'ligament',
  },
  {
    id: 'lumbar_ligament',
    name: '腰椎棘间 / 小关节囊韧带劳损',
    shortName: '腰椎韧带',
    subtitle: '久坐直腰困难、弯腰转身微酸不稳及小关节囊劳损',
    categoryTag: '脊柱稳痛',
    concentrationBadge: '15% 高渗加固',
    mode: 'hypertonic',
    summary: '沿腰椎小关节囊及棘上/棘间韧带后柱张力带附着点精准强化，减轻脊柱节段微动引发的慢性牵痛。',
    untreatedOutcome: '后柱韧带松弛使小关节承受过多剪切压力，反复诱发腰痛与保护性肌痉挛。',
    coursePlan: '3–4 次（每 3–4 周 1 次）',
    onsetWindow: '2–3 次后腰部支撑感增强',
    guidanceNote: '超声旁正中长轴与横轴定位小关节突关节囊外缘',
    rehabHighlight: '循序渐进强化腹横肌及多裂肌脊柱中立位控制',
    curveMappingId: 'facet',
  },
  {
    id: 'plantar_enthesis',
    name: '足底筋膜 / 跟骨止点劳损',
    shortName: '足底止点',
    subtitle: '晨起第一步足跟内侧刺痛、久站行走足底牵痛',
    categoryTag: '止点强化',
    concentrationBadge: '15% 高渗加固',
    mode: 'hypertonic',
    summary: '于跟骨内侧结节筋膜止点深浅面微量分点注射，刺激退变变薄的止点胶原增厚重建，避免激素导致脂肪垫萎缩。',
    untreatedOutcome: '反复微撕裂使足底筋膜止点持续退变疼痛，伴代偿性步态异常。',
    coursePlan: '2–4 次（每 3–4 周 1 次）',
    onsetWindow: '2 次后晨起第一步缓解',
    guidanceNote: '超声足跟内侧平面内避开跟骨脂肪垫深层及胫神经分支',
    rehabHighlight: '配合足底筋膜及比目鱼肌牵伸、足内在肌抓地训练',
    curveMappingId: 'plantar_fascia',
  },
  {
    id: 'pit_nerve',
    name: '浅表皮神经卡压（5% 葡萄糖水分离 PIT）',
    shortName: '皮神经卡压 5%',
    subtitle: '腓浅神经 / 股外侧皮神经 / 上臀神经浅表刺麻灼痛',
    categoryTag: '神经水分离',
    concentrationBadge: '5% 等渗水分离',
    mode: 'pit5',
    summary: '低浓度 5% 等渗葡萄糖在超声监视下围绕卡压神经外周注药水分离，物理抬起紧缩筋膜并直接下调 TRPV1 痛觉高敏，无神经刺激或组织破坏。',
    untreatedOutcome: '增厚筋膜隧道持续钳夹浅表皮神经，引发沿皮节走行的反复针刺、灼热或酸麻痛。',
    coursePlan: '1–3 次（可每周 1 次，通常即刻至数日感轻松）',
    onsetWindow: '当天至 3 天麻痛减轻',
    guidanceNote: '高频超声清晰分辨浅表神经束，针尖严格停留神经外侧筋膜隙水分离',
    rehabHighlight: '结合神经滑动松动（Nerve Gliding）及邻近筋膜温和放松',
    curveMappingId: 'tendon',
  },
];

export const PROLO_INSPECT_LIBRARY: Record<string, InspectContent> = {
  prolo_enthesis: {
    id: 'prolo_enthesis',
    title: '韧带/肌腱骨附着点（Enthesis）',
    category: '加固锚点',
    summary: '高渗葡萄糖的核心注射锚点：通过激活附着点局部成纤维细胞，逐次增厚纤维与骨面的力学结合。',
  },
  prolo_lax_ligament: {
    id: 'prolo_lax_ligament',
    title: '松弛拉长韧带束',
    category: '目标结构',
    summary: '反复扭伤或劳损后胶原呈波浪松弛、应力下骨间异常晃动；经 2–4 次疗程逐步收紧增粗。',
  },
  prolo_osmotic_signal: {
    id: 'prolo_osmotic_signal',
    title: '局部渗透压梯度信号',
    category: '启动机制',
    summary: '12.5%–25% 葡萄糖建立短暂高渗微环境，安全唤醒周边修复细胞释放内源性生长信号。',
  },
  prolo_fibroblast: {
    id: 'prolo_fibroblast',
    title: '激活成纤维细胞',
    category: '胶原合成',
    summary: '接收高渗唤醒信号后迁入止点裂隙，持续编织 I 型新生胶原以提升抗拉刚度。',
  },
  pit_nerve_trunk: {
    id: 'pit_nerve_trunk',
    title: '浅表皮神经主干',
    category: '保护靶体',
    summary: '超声清楚显示神经束走形，5% 葡萄糖水分离针尖全程位于神经外周筋膜隙，不刺入神经内。',
  },
  pit_fascia_ring: {
    id: 'pit_fascia_ring',
    title: '紧缩筋膜卡压环',
    category: '卡压来源',
    summary: '增厚变紧的浅筋膜通道卡压穿行皮神经，水分离液将其物理推离神经表面。',
  },
  pit_hydrodissection: {
    id: 'pit_hydrodissection',
    title: '5% 葡萄糖水分离垫层',
    category: '神经稳态',
    summary: '物理撑开神经周边间隙并抑制 TRPV1 神经源性痛觉放电，不含激素且不引发剧烈炎症。',
  },
};

export const PROLO_PATIENT_FAQS: FaqItem[] = [
  {
    id: 'prolo-vs-prp',
    tag: '方案对比',
    question: '高渗葡萄糖和 PRP 都是“长肉/修复”，诊所里什么时候选葡萄糖、什么时候选 PRP？',
    answer:
      '两者方向互补：高渗葡萄糖（12.5%–25%）性价比较高，擅长大范围多止点“收紧松弛韧带、加固慢劳损腰骶/外踝稳定”，一般分 3–4 次完成且不用抽血；PRP 富含患者自身高浓度生长因子与纤维蛋白支架，单次信号更强、见效幅度及深层部分撕裂/软骨保护能力更突出。医生会根据损伤程度、部位范围与预算共同评估。',
  },
  {
    id: 'prolo-pit5',
    tag: '5% 神经松解',
    question: '为什么“5% 神经水分离”用的是低浓度葡萄糖，和“高渗”一样也会酸胀几天吗？',
    answer:
      '不会。12.5%–25% 高渗主要用于“唤醒止点加固”，所以前 2–4 天微酸胀常见；而 5% 与人体渗透压接近，不刺激引发炎症，核心作用是“超声下把紧绷筋膜从皮神经旁推开（水分离）”并安静下调神经末梢痛觉放电，通常当天或数日内即可感到轻松。',
  },
  {
    id: 'prolo-sugar',
    tag: '血糖安全',
    question: '高渗葡萄糖是“糖水”吗？有糖尿病或控糖需求能不能打？',
    answer:
      '它是医用级无菌葡萄糖溶液，每次局部注射总量仅数毫升、折合含糖量极微量（不到半颗糖），且主要局限于注射微区代谢，一般不会引起全身血糖明显波动（合并糖尿病者就诊时告知医生做好常规血糖记录即可）。',
  },
  {
    id: 'prolo-nsaids',
    tag: '用药提示',
    question: '打完高渗加固后还能吃布洛芬、扶他林或塞来昔布止痛吗？',
    answer:
      '如果本次做的是“12.5%–25% 高渗加固”，前几天轻度酸胀正是促进新胶原生长的启动信号，建议 1–2 周内尽量避免口服或外涂 NSAIDs 类消炎止痛药（如布洛芬、双氯芬酸、塞来昔布），以免削弱加固效果；若纯做“5% 神经水分离”，则无此严格限制。',
  },
];

export const PROLO_CARE_GUIDELINES: CareGuideline[] = [
  {
    phase: '高渗加固后（12.5%–25%）',
    timing: '术后 1–7 天',
    items: [
      '前 2–4 天可能感局部微酸胀紧绷，属正常唤醒信号，可间断温敷或轻度休息缓解',
      '1–2 周内避免服用或外擦 NSAIDs 类消炎镇痛药（以免削弱胶原增生信号）',
    ],
    warning: '通常每 3–4 周复诊评估并完成下一轮，3–4 次后收紧效果最稳固',
  },
  {
    phase: '5% 神经水分离后',
    timing: '术后 24–72 小时',
    items: [
      '注射后即可温和日常活动，观察原刺痛或麻木区是否逐日减轻',
      '保持针眼清洁干燥 24 小时，按指导做轻柔无痛的神经滑动练习',
    ],
  },
  {
    phase: '力量巩固配合',
    timing: '疗程全程',
    items: [
      '高渗加固韧带后须同步强化周围动态稳定肌群（如踝周腓骨肌、膝周股四头肌或核心多裂肌）',
    ],
  },
];

export const PROLO_CLINICAL_REFERENCES: ReferenceItem[] = [
  {
    id: 'prolo-ref-guide',
    citation: 'Rabago D et al. Phys Med Rehabil Clin N Am (2016) & Hauser RA et al. Clin Med Insights Arthritis Musculoskelet Disord',
    summary: '总结 12.5%–25% 葡萄糖增生疗法经渗透压诱导附着点成纤维细胞增殖与 I 型胶原合成，在慢性外踝不稳、骶髂痛、足底筋膜及腰骶劳损中的临床循证表现。',
  },
  {
    id: 'prolo-ref-pit',
    citation: 'Lyftogt J / Lam KHS et al. J Pain Res & Lam SKH et al. Reg Anesth Pain Med (2020)',
    summary: '阐述超声引导 5% 等渗葡萄糖神经水分离（Perineural Injection Therapy）通过机械松解筋膜卡压与下调 TRPV1 受体高敏缓解神经源性疼痛而不引起神经损伤。',
  },
];

export function evaluateProloMetrics(sessionProgress: number): {
  tightness: number;
  laxityWobble: number;
  enthesisStrength: number;
  phaseTitle: string;
  phaseSubtitle: string;
  mappedDay: number;
} {
  const p = Math.max(0, Math.min(1, sessionProgress));
  const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));

  const tightness = lerp(24, 84, Math.pow(p, 0.85));
  const laxityWobble = lerp(82, 18, Math.pow(p, 0.9));
  const enthesisStrength = lerp(28, 79, Math.pow(p, 0.88));
  const mappedDay = Math.round(lerp(0, 120, p));

  const milestone =
    PROLO_SESSIONS.reduce((best, cur) =>
      Math.abs(cur.progress - p) < Math.abs(best.progress - p) ? cur : best
    ) || PROLO_SESSIONS[0];

  return {
    tightness,
    laxityWobble,
    enthesisStrength,
    phaseTitle: milestone.title,
    phaseSubtitle: milestone.summary,
    mappedDay,
  };
}

export function evaluatePitMetrics(progress: number): {
  tunnelSpace: number;
  nerveFiring: number;
  fasciaTension: number;
  phaseTitle: string;
  phaseSubtitle: string;
} {
  const p = Math.max(0, Math.min(1, progress));
  const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));

  const tunnelSpace = lerp(22, 88, p);
  const nerveFiring = lerp(86, 16, p);
  const fasciaTension = lerp(84, 24, p);

  let phaseTitle = '初始卡压 · 筋膜束缚激惹';
  let phaseSubtitle = '浅表皮神经穿越狭窄增厚筋膜环，局部微挤压诱发 TRPV1 神经源性痛觉放电。';
  if (p >= 0.3 && p < 0.7) {
    phaseTitle = '水分离推进 · 筋膜物理抬升';
    phaseSubtitle = '超声监视下 5% 等渗葡萄糖贴靠神经外侧注入，柔和推开粘连筋膜层，不损伤神经束。';
  } else if (p >= 0.7) {
    phaseTitle = '松解稳态 · 痛觉信号平息';
    phaseSubtitle = '神经周边间隙充分打开、TRPV1 敏感放电显著下调，通常无激素反跳且可配合神经滑动训练。';
  }

  return { tunnelSpace, nerveFiring, fasciaTension, phaseTitle, phaseSubtitle };
}
