export type TreatmentModalityId = 'prp' | 'ha' | 'steroid' | 'prolotherapy';

export interface ModalityPortMeta {
  id: TreatmentModalityId;
  shortLabel: string;
  fullName: string;
  status: 'active' | 'planned';
  scopeTag: string;
  briefNote: string;
  primaryRole: string;
}

export const TREATMENT_MODALITIES: ModalityPortMeta[] = [
  {
    id: 'prp',
    shortLabel: 'PRP',
    fullName: '富血小板血浆 (PRP)',
    status: 'active',
    scopeTag: '自体生物修复',
    briefNote: '利用自体高浓度血小板释放生长与抗炎因子，促进部分损伤组织重塑与关节内稳态恢复。',
    primaryRole: '结构修复 · 抗炎调节 · 支架缓释',
  },
  {
    id: 'ha',
    shortLabel: '玻璃酸钠',
    fullName: '玻璃酸钠（关节润滑与滑囊/腱周防粘连）',
    status: 'active',
    scopeTag: '润滑减震 · 滑动防粘连',
    briefNote: '关节腔内黏弹性润滑减震，及肩峰下滑囊、外周滑囊、肌腱韧带周围物理隔离防粘连。',
    primaryRole: '黏弹性缓冲 · 滑囊腱周隔离 · 减少摩擦粘连',
  },
  {
    id: 'steroid',
    shortLabel: '类固醇',
    fullName: '糖皮质激素（局部抗炎阻滞）',
    status: 'planned',
    scopeTag: '端口预留 · 急性抗炎',
    briefNote: '强效快速抑制急性局部炎症渗出与疼痛传导，多用于短期症状控制，不直接促进胶原再生（该模块 3D 演示端口已预留）。',
    primaryRole: '快速控炎 · 短期镇痛',
  },
  {
    id: 'prolotherapy',
    shortLabel: '高渗葡萄糖',
    fullName: '高渗葡萄糖（韧带增生加固与止点修复）',
    status: 'active',
    scopeTag: '韧带加固 · 止点增厚',
    briefNote: '采用 12.5%–25% 医用高渗葡萄糖，在超声引导下精准注入松弛韧带与退变肌腱骨附着点，促进自身胶原增厚收紧。',
    primaryRole: '韧带收紧增稳 · 止点加固 · 慢性腱病',
  },
];
