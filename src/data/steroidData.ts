import type { CareGuideline, FaqItem, IndicationId, InspectContent, ReferenceItem } from './prpData';
import type { HealingPhaseId } from '../model/efficacyModel';

export type SteroidChapterId = 'steroid_prep' | 'steroid_mechanism' | 'steroid_sites';

export type SteroidLayerId = 'crystals' | 'cytokineBlock' | 'effusionClear' | 'rehabWindow';

export type SteroidSiteId =
  | 'ptt_tenosynovitis'
  | 'de_quervain'
  | 'subacromial_bursitis'
  | 'knee_synovitis'
  | 'morton_neuroma'
  | 'trochanteric_bursitis';

export interface SteroidPrepStageInfo {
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

export interface SteroidMechanismPillarInfo {
  id: SteroidLayerId;
  badge: string;
  title: string;
  accentColor: string;
  summary: string;
  factors: { name: string; role: string; color: string }[];
}

export interface SteroidSiteInfo {
  id: SteroidSiteId;
  name: string;
  shortName: string;
  subtitle: string;
  categoryTag: string;
  formulaBadge: string;
  summary: string;
  untreatedOutcome: string;
  onsetWindow: string;
  coursePlan: string;
  guidanceNote: string;
  rehabHighlight: string;
  curveMappingId: IndicationId;
}

export const STEROID_CHAPTER_META: {
  id: SteroidChapterId;
  step: number;
  title: string;
  shortTitle: string;
}[] = [
  { id: 'steroid_prep', step: 1, title: '药物配比与超声鞘内注射', shortTitle: '1. 配制与注射' },
  { id: 'steroid_mechanism', step: 2, title: '胫后肌腱消炎与无痛康复窗口', shortTitle: '2. 消炎机制与窗口期' },
  { id: 'steroid_sites', step: 3, title: '腱鞘炎 / 滑囊 / 神经瘤适用部位', shortTitle: '3. 适用部位' },
];

export const STEROID_FORMULA_SPEC = {
  betamethasoneMl: 1,
  lidocaineMl: 2,
  salineMl: 2,
  totalMl: 5,
  drugName: '复方倍他米松（1 支 / 1 mL）',
  onsetSummary: '利多卡因 10 分钟内镇痛；倍他米松磷酸钠 24–48 小时起效，缓释二丙酸酯维持 2–6 周',
  flareNote: '注射后 24–48 小时约 10–15% 患者会出现一过性“微结晶反应”（局部微酸胀），冰敷休息 1–2 天即可自行消退。',
};

export const STEROID_PREP_STAGES: SteroidPrepStageInfo[] = [
  {
    id: 'mix',
    stepNumber: 1,
    title: '经典消炎配比（共 5 mL）',
    shortLabel: '药物配比',
    tStart: 0,
    tEnd: 0.34,
    tFocus: 0.16,
    durationBadge: '双相速效+缓释',
    summary:
      '临床常用 1 支复方倍他米松（1 mL）配伍 2 mL 利多卡因与 2 mL 0.9% 氯化钠（共 5 mL），按腔隙大小精准取用，兼顾快速止痛与温和分散。',
    keyMetrics: [
      { label: '核心主药', value: '1 支倍他米松 (1 mL)' },
      { label: '稀释配伍', value: '2 mL 利多 + 2 mL 盐水' },
      { label: '双相起效', value: '24–48h 速效 / 2–6w 缓释' },
    ],
  },
  {
    id: 'ultrasound',
    stepNumber: 2,
    title: '实时超声分辨腱鞘与肌腱',
    shortLabel: '超声定位',
    tStart: 0.34,
    tEnd: 0.68,
    tFocus: 0.52,
    durationBadge: '避开肌腱实质',
    summary:
      '高频超声清晰识别肌腱纤维束与肿胀滑膜腱鞘（或滑囊/神经瘤）之间的低回声渗出腔，针尖仅进入鞘腔或滑囊内，绝不穿刺正常肌腱实质。',
    keyMetrics: [
      { label: '进针方式', value: '超声平面内实时引导' },
      { label: '安全铁律', value: '进鞘/囊腔，避肌腱实质' },
      { label: '保护边界', value: '避让血管与神经干' },
    ],
  },
  {
    id: 'inject',
    stepNumber: 3,
    title: '鞘内/滑囊精准消炎注射',
    shortLabel: '精准消炎',
    tStart: 0.68,
    tEnd: 1.0,
    tFocus: 0.88,
    durationBadge: '门诊 10 分钟',
    summary:
      '药液均匀包裹红肿渗出的腱鞘滑膜或滑囊腔，迅速平息急慢性滑膜炎并打开 2–6 周无痛窗口期，帮助顺利衔接收获期物理与肌力康复。',
    keyMetrics: [
      { label: '靶区剂量', value: '鞘内 1–2 / 滑囊 3–5 mL' },
      { label: '结晶提示', value: '24–48h 短暂微胀正常' },
      { label: '核心价值', value: '打开无痛康复窗口期' },
    ],
  },
];

export const STEROID_MECHANISM_PILLARS: SteroidMechanismPillarInfo[] = [
  {
    id: 'crystals',
    badge: '阶段 1',
    title: '双相微晶与结晶反应',
    accentColor: '#fbbf24',
    summary: '磷酸钠 24–48 小时快速起效；微晶缓释 2–6 周，前 48 小时少数人有短暂结晶酸胀。',
    factors: [
      { name: '双相微结晶', role: '速效成分当日消炎，缓释微晶持续平稳释药', color: '#fbbf24' },
      { name: '24–48h 短暂结晶反应', role: '局部滑膜轻微一过性酸胀，冰敷休息可退', color: '#fde047' },
    ],
  },
  {
    id: 'cytokineBlock',
    badge: '阶段 2',
    title: '炎症风暴阻断',
    accentColor: '#fb7185',
    summary: '强效抑制磷脂酶 A₂ 与前列腺素、白介素等致痛炎性因子，快速止痛。',
    factors: [
      { name: 'PGE₂ / 炎性因子', role: '急慢性滑膜高炎性水肿快速回落', color: '#fb7185' },
      { name: '神经末梢降敏', role: '配合利多卡因显著平息疼痛传导', color: '#fda4af' },
    ],
  },
  {
    id: 'effusionClear',
    badge: '阶段 3',
    title: '腱鞘渗出吸收',
    accentColor: '#38bdf8',
    summary: '降低滑膜毛细血管渗漏，使胫后肌腱周围肿胀积液迅速吸收、鞘腔变薄。',
    factors: [
      { name: '水肿积液消退', role: '红肿增厚的腱鞘滑膜快速回缩', color: '#38bdf8' },
      { name: '嵌顿卡压解除', role: '恢复内踝后方腱鞘顺畅通畅空间', color: '#7dd3fc' },
    ],
  },
  {
    id: 'rehabWindow',
    badge: '核心目的',
    title: '无痛康复窗口期',
    accentColor: '#34d399',
    summary: '在疼痛解除的 2–6 周黄金期推进足弓与小腿肌力康复，防止停药后复发。',
    factors: [
      { name: '无痛滑动轨迹', role: '2–6 周疼痛显著下降，适合介入规范康复', color: '#34d399' },
      { name: '防反跳巩固', role: '通过足踝内翻/提踵训练消除致病力学负荷', color: '#6ee7b7' },
    ],
  },
];

export const STEROID_SITES: SteroidSiteInfo[] = [
  {
    id: 'ptt_tenosynovitis',
    name: '胫后肌腱腱鞘炎（足内侧痛 / 足弓塌陷痛）',
    shortName: '胫后肌腱鞘炎',
    subtitle: '内踝后下方滑膜肿胀压痛、提踵或长走酸痛加重',
    categoryTag: '足踝腱鞘炎',
    formulaBadge: '鞘内 1.5–2 mL',
    summary:
      '超声导引下将 1.5–2 mL 配比药液（1支倍他米松+2mL利多+2mL盐水稀释液）准确注入内踝后方至舟骨粗隆间肿胀的腱鞘腔内，快速退肿止痛，为足弓支撑与胫后肌康复赢得宝贵无痛窗口。',
    untreatedOutcome: '持续滑膜积液摩擦可加速肌腱变性甚至足弓渐进塌陷。',
    coursePlan: '单次见效（全年同部位不超 2 次）',
    onsetWindow: '24–48h 起效 · 窗口期 2–6 周',
    guidanceNote: '高频超声定位内踝后侧胫后肌腱鞘液性暗区，避开胫后动静脉及胫神经',
    rehabHighlight: '消痛 48h 后配合短足运动、渐进提踵与足弓支撑鞋垫',
    curveMappingId: 'tendon',
  },
  {
    id: 'de_quervain',
    name: '桡骨茎突狭窄性腱鞘炎（妈妈手 / 拇指背痛）',
    shortName: '桡骨茎突腱鞘炎',
    subtitle: '手腕桡侧抱娃或拧毛巾刺痛、Finkelstein 征阳性',
    categoryTag: '腕部腱鞘炎',
    formulaBadge: '鞘内 1–1.5 mL',
    summary:
      '第一伸肌间隔内拇长展肌与拇短伸肌腱鞘明显充血狭小。超声确认鞘腔后注入约 1–1.5 mL 倍他米松稀释液，迅速消除鞘管水肿增厚、恢复肌腱自由滑动。',
    untreatedOutcome: '腱鞘反复卡压纤维增生形成硬结，常导致长期握持疼痛或弹响。',
    coursePlan: '多为 1 次精准鞘内注射即可缓解',
    onsetWindow: '24–48h 痛感骤减',
    guidanceNote: '超声短/长轴避开桡动脉及桡神经浅支，确认药液沿腱鞘上下完整包绕',
    rehabHighlight: '术后 48 小时减少拧转负重，窗口期开展拇指温和滑动拉伸',
    curveMappingId: 'tendon',
  },
  {
    id: 'subacromial_bursitis',
    name: '肩峰下滑囊炎（急性肩袖周围炎 / 夜间痛）',
    shortName: '肩峰下滑囊炎',
    subtitle: '抬肩 60°–120° 疼痛弧、夜晚侧卧患肩痛醒',
    categoryTag: '滑囊炎症',
    formulaBadge: '囊内 3–5 mL',
    summary:
      '针对明显急性炎性渗出或夜间剧痛期肩峰下滑囊炎，超声引导将 3–5 mL 完整配比液注入肩峰下滑囊，迅速压制充血肿胀、缓解夜间痛，打开肩袖康复训练窗口。',
    untreatedOutcome: '持续剧痛致患者不敢抬肩，数周内即可继发肩关节粘连（冻结肩）。',
    coursePlan: '急性期 1 次控炎衔接康复（后续结构修复可评估 PRP/玻璃酸钠）',
    onsetWindow: '24–72h 夜间痛明显回落',
    guidanceNote: '外侧入路超声实时监测针尖进入三角肌与肩袖之间的滑囊低回声隙',
    rehabHighlight: '进入无痛窗口期即刻推进钟摆运动、爬墙及肩胛稳定训练',
    curveMappingId: 'tendon',
  },
  {
    id: 'knee_synovitis',
    name: '膝关节明显滑膜炎（急性红肿积液 / 疼痛期）',
    shortName: '膝滑膜炎症',
    subtitle: '关节明显肿胀渗液、屈伸憋胀痛及行走受限',
    categoryTag: '关节腔强效消炎',
    formulaBadge: '腔内 4–5 mL',
    summary:
      '当膝关节处于明显滑膜充血与炎性渗出高潮时，先行超声定位抽净过多炎性积液，随即注入 5 mL 复方倍他米松稀释液，迅速遏制滑膜炎症级联反应。',
    untreatedOutcome: '高浓度炎性介质持续滞留关节腔，直接加速软骨基质分解。',
    coursePlan: '1 次控炎压潮（半年后可按需衔接玻璃酸钠或 PRP 保养）',
    onsetWindow: '24–48h 肿胀与紧绷缓解',
    guidanceNote: '超声确认髌上囊穿刺，先抽吸积液再均匀推注，严格无菌操作',
    rehabHighlight: '消肿后立刻启动股四头肌等长收缩、直腿抬高及低负荷康复',
    curveMappingId: 'cartilage',
  },
  {
    id: 'morton_neuroma',
    name: '莫顿神经瘤（前足 3–4 趾跖间灼痛 / 踩石感）',
    shortName: '莫顿神经瘤',
    subtitle: '第 3–4 跖骨头间足底灼痛、穿紧鞋捏压前足痛甚',
    categoryTag: '跖间神经炎',
    formulaBadge: '瘤周 1–1.5 mL',
    summary:
      '第 3–4 跖骨间趾总神经长期受挤压产生炎性水肿及纤维假瘤。超声从足背 3–4 跖蹼入路将 1–1.5 mL 倍他米松稀释液精准包裹神经瘤周围，消除神经炎性肿胀。',
    untreatedOutcome: '神经周围充血水肿持续加重并不可逆纤维硬化，行走痛剧烈。',
    coursePlan: '1–2 次背侧精准注射配合宽头减压鞋垫',
    onsetWindow: '2–5 天踩石灼痛减轻',
    guidanceNote: '足背侧短轴+长轴超声定位第 3–4 跖骨头间低回声梭形包块，避开神经实质内暴力推注',
    rehabHighlight: '改穿前足宽头鞋并加装跖骨垫（Metatarsal Pad）分散跖间压力',
    curveMappingId: 'plantar_fascia',
  },
  {
    id: 'trochanteric_bursitis',
    name: '股骨大转子滑囊炎（髋外侧急性压痛）',
    shortName: '大转子滑囊炎',
    subtitle: '侧卧压痛、上下楼及长走后大腿根外侧刺痛',
    categoryTag: '髋部滑囊',
    formulaBadge: '囊内 3–5 mL',
    summary:
      '髂胫束与大转子骨面之间滑囊处于明显充血炎症时，超声将 3–5 mL 倍他米松配比液平铺注入滑囊层间，快速熄灭滑囊痛点并开启臀中肌稳定训练窗口。',
    untreatedOutcome: '持续滑囊炎与疼痛抑制会导致臀肌代偿萎缩与步态跛行。',
    coursePlan: '1 次控炎配合臀中肌力量纠正训练',
    onsetWindow: '24–72h 侧卧压痛减轻',
    guidanceNote: '侧卧位超声清晰分辨大转子外侧皮质骨面与髂胫束深面之间的滑囊炎性渗出',
    rehabHighlight: '消痛窗口期行侧抬腿、贝壳式及避免患侧长期交叉跷二郎腿',
    curveMappingId: 'ligament',
  },
];

export const STEROID_INSPECT_LIBRARY: Record<string, InspectContent> = {
  steroid_betamethasone: {
    id: 'steroid_betamethasone',
    title: '复方倍他米松（1 支 / 1 mL 双相混悬液）',
    category: '核心消炎主药',
    summary:
      '含速效倍他米松磷酸钠（24–48 小时快速压制炎症）与缓释二丙酸倍他米松微结晶（持续 2–6 周平稳控炎）。注射前 24–48 小时约少数人会出现一过性结晶刺激酸胀，冰敷即可消退。',
  },
  steroid_lidocaine_saline: {
    id: 'steroid_lidocaine_saline',
    title: '2 mL 利多卡因 + 2 mL 0.9% 氯化钠稀释液',
    category: '镇痛与稀释配伍',
    summary:
      '2 mL 利多卡因提供 10 分钟内即时局部镇痛并帮助诊断确认靶点；2 mL 等渗生理盐水将主药混悬液适度稀释分散，减少局部晶体积聚并平顺铺展于滑囊或腱鞘内。',
  },
  steroid_syringe_5ml: {
    id: 'steroid_syringe_5ml',
    title: '5 mL 标准配伍混悬液（按靶区容量取用）',
    category: '临床配比总液',
    summary:
      '总计 5 mL（1 mL 倍他米松 + 2 mL 利多卡因 + 2 mL 盐水）。肩峰下滑囊、大转子滑囊、膝关节等大腔隙常注 3–5 mL；胫后肌腱鞘、桡骨茎突腱鞘、莫顿神经瘤等窄腔取 1–2 mL。',
  },
  steroid_ptt_tendon: {
    id: 'steroid_ptt_tendon',
    title: '胫后肌腱（PTT · 保护核心纤维）',
    category: '解剖结构 · 足踝内侧',
    summary:
      '绕行内踝后下方止于足舟骨粗隆，是维持内侧纵弓的主力肌腱。注射铁律：超声确保药液严格包绕在腱鞘腔内，绝不直接刺入肌腱纤维内部以免削弱肌腱抗拉强度。',
  },
  steroid_sheath_inflammation: {
    id: 'steroid_sheath_inflammation',
    title: '肿胀炎症腱鞘 / 滑膜渗出层',
    category: '核心治疗靶区',
    summary:
      '急慢性腱鞘炎时滑膜壁充血增厚、积液增多，使肌腱滑动受阻并引发刺痛。倍他米松通过阻断炎性介质让渗出液快速吸收、打开无痛康复窗口期。',
  },
  steroid_crystal_flare: {
    id: 'steroid_crystal_flare',
    title: '双相微结晶与 24–48 小时短暂结晶反应',
    category: '药物特性',
    summary:
      '复方倍他米松中的缓释二丙酸酯微晶颗粒在术后最初 24–48 小时内可能引起短暂一过性局部微酸胀（结晶性滑膜刺激），并非感染，冰敷休息 1–2 天即自愈，随后即进入明显消痛期。',
  },
  steroid_rehab_window: {
    id: 'steroid_rehab_window',
    title: '2–6 周无痛康复黄金窗口期',
    category: '治疗核心价值',
    summary:
      '类固醇不直接修复磨损结构，真正的长期稳固来自借助注射后疼痛大幅减轻的 2–6 周无痛期，规范开展肌力、平衡与生物力学矫正训练，治标更助治本。',
  },
  steroid_morton_neuroma: {
    id: 'steroid_morton_neuroma',
    title: '莫顿神经瘤（第 3–4 跖骨头间神经炎性肿大）',
    category: '足前部神经卡压痛',
    summary:
      '位于第 3–4 跖骨头之间跖横韧带下方，因长期穿鞋挤压摩擦导致足底趾总神经炎性充血纤维化。经足背超声精准鞘周注药可快速消肿减轻踩石痛。',
  },
};

export const STEROID_PATIENT_FAQS: FaqItem[] = [
  {
    id: 'steroid-faq-1',
    tag: '起效与结晶反应',
    question: '打完倍他米松后多久起效？为什么头两天有时反而胀一点？',
    answer:
      '配比中的 2 mL 利多卡因在 10 分钟内即可减轻表浅疼痛；待局麻药效于 2–4 小时退去后，极少数患者（约 10–15%）在术后 24–48 小时内会出现轻微酸胀或微热感，这被称为“短暂结晶反应”，是微结晶缓释颗粒激活期间的一过性正常反应，冰敷休息 1–2 天即可消退。倍他米松快速磷酸钠通常在 24–48 小时全面起效消炎。',
  },
  {
    id: 'steroid-faq-2',
    tag: '康复窗口期',
    question: '既然类固醇是消炎，为什么还需要打这一针？',
    answer:
      '当腱鞘炎、滑囊炎或急性滑膜炎痛到无法发力训练时，康复动作会引发保护性痉挛和代偿。快速消炎止痛的意义在于帮您打开 2–6 周的“无痛康复黄金窗口期”——趁炎症熄灭、滑动顺畅时把相关肌力和生物力学练稳，才能避免停药后老毛病卷土重来。',
  },
  {
    id: 'steroid-faq-3',
    tag: '安全与频次',
    question: '超声引导下打类固醇安全吗？同一部位能反复打吗？',
    answer:
      '安全的关键在于“超声实时精准控深”。超声确保针尖严格停留在腱鞘间隙、滑囊或关节腔内而绝不刺入肌腱核心纤维，大幅降低肌腱脆断风险。同一部位通常每年不超过 2–3 次；若 1–2 次消炎窗口后仍需长期结构加固或软骨修复，建议转为 PRP、玻璃酸钠或高渗葡萄糖方案。',
  },
  {
    id: 'steroid-faq-4',
    tag: '血糖影响',
    question: '我有糖尿病或三高，局部注射 1 支倍他米松会影响血糖吗？',
    answer:
      '局部囊内或鞘内微量注射吸收入血很少，绝大多数人无明显体感；但糖尿病患者注射后 2–5 天内可能出现一过性空腹或餐后血糖轻微升高，属预期药理反应，期间按时测血糖、规律用药即可逐步回落至平稳水平。',
  },
];

export const STEROID_CARE_GUIDELINES: CareGuideline[] = [
  {
    phase: '结晶反应护理',
    timing: '术后 0–48 小时',
    items: [
      '局麻退去后若感到轻微酸胀（短暂结晶反应），可用毛巾包裹冰袋间断冰敷 15 分钟，避免热敷及用力按揉针眼',
      '保持穿刺点干燥清洁 24 小时，避免泡澡、游泳',
    ],
    warning: '警示分辨：正常结晶反应仅微酸胀且 48 小时内减轻；若 3 天后反而红肿热痛剧增或伴发热，请及时联系医生',
  },
  {
    phase: '无痛康复窗口',
    timing: '第 3 天 – 第 6 周',
    items: [
      '痛感明显回落后勿误以为“已经彻底好了”而立刻猛烈跑跳，应前 1 周温和过渡',
      '遵循康复师方案利用 2–6 周无痛窗口进行针对性肌力与支具矫正（如胫后肌腱护弓训练、臀中肌稳定性训练、前足减压垫等）',
    ],
  },
  {
    phase: '复诊与转换',
    timing: '第 4–6 周起',
    items: [
      '通常单次即可打开窗口；同一部位全年建议不超过 2–3 次，两次间隔 ≥ 6–8 周',
      '若炎症平息后伴随明确肌腱磨损、软骨退变或韧带松弛，可评估过渡至 PRP 或高渗葡萄糖进行长期组织重塑',
    ],
  },
];

export const STEROID_CLINICAL_REFERENCES: ReferenceItem[] = [
  {
    id: 'st-ref-dequervain',
    citation: 'Peters-Veluthamaningal C et al. Cochrane / Ann Rheum Dis',
    summary: '超声精准引导腱鞘内注射倍他米松显著提升桡骨茎突腱鞘炎（De Quervain）与足踝腱鞘炎初次缓解率并规避皮下脂肪萎缩。',
  },
  {
    id: 'st-ref-flare',
    citation: 'Stephens MB et al. Am Fam Physician (Soft Tissue Injections)',
    summary: '详述糖皮质激素混悬液局部注射后 24–48 小时短暂微结晶反应的临床特征与冰敷保守处理原则。',
  },
  {
    id: 'st-ref-morton',
    citation: 'Thomson CE / Matthews BG et al. Foot & Ankle Int',
    summary: '超声定位第 3–4 跖骨头间跖蹼背侧入路注入低剂量类固醇联合减压鞋垫，有效缓解莫顿神经瘤疼痛与神经周水肿。',
  },
];

export function evaluateSteroidMetricsAtDay(day: number): {
  phase: HealingPhaseId;
  crystalFlareRisk: number;
  inflammationLevel: number;
  painRelief: number;
  rehabWindowActive: boolean;
  phaseTitle: string;
  phaseSubtitle: string;
} {
  const d = Math.max(0, Math.min(365, day));
  const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));

  if (d <= 2) {
    const t = d / 2;
    return {
      phase: 'activation',
      crystalFlareRisk: Math.round(lerp(82, 32, t)),
      inflammationLevel: Math.round(lerp(88, 52, t)),
      painRelief: Math.round(lerp(42, 74, t)),
      rehabWindowActive: false,
      phaseTitle: '起效启动与短暂结晶反应窗（0–48 小时）',
      phaseSubtitle: '速效成分启动抑炎；微结晶颗粒释放初期偶有轻微酸胀感（冰敷即退），48 小时内避免剧烈负重。',
    };
  }

  if (d <= 42) {
    const t = (d - 2) / 40;
    const peakRelief = d <= 18 ? lerp(74, 88, (d - 2) / 16) : lerp(88, 76, (d - 18) / 24);
    return {
      phase: 'proliferation',
      crystalFlareRisk: 0,
      inflammationLevel: Math.round(lerp(52, 14, t)),
      painRelief: Math.round(peakRelief),
      rehabWindowActive: true,
      phaseTitle: '快速消炎与无痛康复黄金窗口（第 3 天–6 周）',
      phaseSubtitle: '腱鞘红肿渗出大幅吸收、疼痛明显下降，正值开展肌肉力量与足踝生物力学训练的黄金无痛期。',
    };
  }

  const t = (d - 42) / 323;
  return {
    phase: 'remodeling',
    crystalFlareRisk: 0,
    inflammationLevel: Math.round(lerp(14, 46, t)),
    painRelief: Math.round(lerp(76, 44, t)),
    rehabWindowActive: false,
    phaseTitle: '药效渐退与康复巩固期（2–12 月）',
    phaseSubtitle: '缓释抗炎浓度逐步代谢；无痛期内建立的肌肉力量与足弓鞋垫支撑决定长期是否稳定防复发。',
  };
}
