import type { IndicationId } from '../data/prpData';

export type HealingPhaseId = 'activation' | 'proliferation' | 'remodeling';

export interface EfficacySnapshot {
  day: number;
  phase: HealingPhaseId;
  phaseTitle: string;
  phaseSubtitle: string;
  prp: number;
  steroid: number;
  ha: number;
  prolotherapy: number;
  rest: number;
  growthFactors: number;
  inflammation: number;
  fibrinScaffold: number;
  tissueStrength: number;
}

export interface TimelineLandmark {
  day: number;
  label: string;
  shortLabel: string;
}

export const TIMELINE_LANDMARKS: TimelineLandmark[] = [
  { day: 0, label: '第 0 天 · 注射当日', shortLabel: 'D0' },
  { day: 3, label: '第 3 天 · 激活峰值', shortLabel: 'D3' },
  { day: 7, label: '第 1 周 · 支架缓释', shortLabel: 'W1' },
  { day: 14, label: '第 2 周 · 炎症下降', shortLabel: 'W2' },
  { day: 28, label: '第 4 周 · 交叉反超', shortLabel: 'W4' },
  { day: 60, label: '第 2 月 · 胶原增殖', shortLabel: 'M2' },
  { day: 90, label: '第 3 月 · 重塑高峰', shortLabel: 'M3' },
  { day: 180, label: '第 6 月 · 稳定巩固', shortLabel: 'M6' },
  { day: 365, label: '第 12 月 · 稳态维持', shortLabel: 'M12' },
];

const ANCHOR_P = [0, 0.1, 0.2, 0.32, 0.46, 0.62, 0.76, 0.9, 1.0];
const ANCHOR_DAY = [0, 3, 7, 14, 28, 60, 90, 180, 365];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function progressToDay(p: number): number {
  const x = clamp(p, 0, 1);
  for (let i = 0; i < ANCHOR_P.length - 1; i++) {
    if (x <= ANCHOR_P[i + 1]) {
      const span = ANCHOR_P[i + 1] - ANCHOR_P[i];
      const t = span > 0 ? (x - ANCHOR_P[i]) / span : 0;
      return Math.round(ANCHOR_DAY[i] + t * (ANCHOR_DAY[i + 1] - ANCHOR_DAY[i]));
    }
  }
  return 365;
}

export function dayToProgress(day: number): number {
  const d = clamp(day, 0, 365);
  for (let i = 0; i < ANCHOR_DAY.length - 1; i++) {
    if (d <= ANCHOR_DAY[i + 1]) {
      const span = ANCHOR_DAY[i + 1] - ANCHOR_DAY[i];
      const t = span > 0 ? (d - ANCHOR_DAY[i]) / span : 0;
      return ANCHOR_P[i] + t * (ANCHOR_P[i + 1] - ANCHOR_P[i]);
    }
  }
  return 1;
}

export function formatDayLabel(day: number): string {
  const d = Math.round(clamp(day, 0, 365));
  if (d === 0) return '第 0 天（注射当日）';
  if (d < 14) return `第 ${d} 天`;
  if (d < 56) {
    const weeks = (d / 7).toFixed(1).replace(/\.0$/, '');
    return `第 ${weeks} 周（${d}天）`;
  }
  const months = (d / 30).toFixed(1).replace(/\.0$/, '');
  return `第 ${months} 个月`;
}

interface IndicationTuning {
  onsetSpeed: number;
  peakScore: number;
  longTermRetain: number;
  haPeak: number;
  haFloor: number;
  proloPeak: number;
}

const INDICATION_TUNING: Record<IndicationId, IndicationTuning> = {
  ligament: { onsetSpeed: 1.0, peakScore: 86, longTermRetain: 83, haPeak: 50, haFloor: 40, proloPeak: 61 },
  tendon: { onsetSpeed: 0.85, peakScore: 87, longTermRetain: 84, haPeak: 48, haFloor: 39, proloPeak: 56 },
  muscle: { onsetSpeed: 1.45, peakScore: 90, longTermRetain: 88, haPeak: 47, haFloor: 39, proloPeak: 50 },
  cartilage: { onsetSpeed: 0.92, peakScore: 83, longTermRetain: 78, haPeak: 66, haFloor: 46, proloPeak: 52 },
  meniscus: { onsetSpeed: 0.96, peakScore: 82, longTermRetain: 77, haPeak: 61, haFloor: 44, proloPeak: 53 },
  plantar_fascia: { onsetSpeed: 0.94, peakScore: 85, longTermRetain: 82, haPeak: 46, haFloor: 38, proloPeak: 58 },
  patellar_tendon: { onsetSpeed: 0.9, peakScore: 85, longTermRetain: 81, haPeak: 47, haFloor: 39, proloPeak: 57 },
  facet: { onsetSpeed: 1.15, peakScore: 84, longTermRetain: 79, haPeak: 51, haFloor: 41, proloPeak: 59 },
  si_joint: { onsetSpeed: 1.08, peakScore: 84, longTermRetain: 79, haPeak: 50, haFloor: 40, proloPeak: 61 },
};

export function evaluateEfficacyAtDay(dayInput: number, indicationId: IndicationId): EfficacySnapshot {
  const day = clamp(dayInput, 0, 365);
  const tune = INDICATION_TUNING[indicationId];

  const gfSurge = 92 * (1 - Math.exp(-day / 0.8)) * Math.exp(-Math.max(0, day - 2) / 14);
  const gfTail = 14 * Math.exp(-day / 45);
  const growthFactors = clamp(day < 0.2 ? 15 + day * 300 : gfSurge + gfTail, 8, 96);

  const fibrinBuild = 1 - Math.exp(-Math.max(0.2, day) / 0.9);
  const fibrinResorb = Math.exp(-Math.max(0, day - 10) / 22);
  const fibrinScaffold = clamp(day === 0 ? 12 : 90 * fibrinBuild * fibrinResorb, 0, 92);

  const baselineInflam = 82;
  const activationPulse = 10 * Math.exp(-Math.pow((day - 2.5) / 2.2, 2));
  const antiInflamDrop = 67 * (1 - Math.exp(-day / (14 / tune.onsetSpeed)));
  const inflammation = clamp(baselineInflam + activationPulse - antiInflamDrop, 12, 92);

  const strengthClimb = 1 - Math.exp(-Math.max(0, day - 5) / (46 / tune.onsetSpeed));
  const tissueStrength = clamp(24 + (tune.peakScore - 22) * strengthClimb, 24, 94);

  // 1) PRP: temporary D2-4 activation dip -> crosses steroid ~W4 -> peaks M3-6 -> durable M6-12 sustain
  const prpDip = -7.5 * Math.exp(-Math.pow((day - 2.6) / 2.3, 2));
  const effDay = day * tune.onsetSpeed;
  const prpRise = 1 / (1 + Math.exp(-(effDay - 20) / 9.5)) - 1 / (1 + Math.exp(20 / 9.5));
  const prpNorm = prpRise / (1 - 1 / (1 + Math.exp(20 / 9.5)));
  const prpDecay = Math.max(0, day - 180) / 185;
  const prpBase = 24 + (tune.peakScore - 24) * prpNorm - (tune.peakScore - tune.longTermRetain) * prpDecay;
  const prp = clamp(prpBase + prpDip, 14, 95);

  // 2) Corticosteroid ("类固醇"): rapid D2-10 spike, wears off M1.5-4 back near baseline
  const steroidFast = 1 - Math.exp(-day / 2.2);
  const steroidFade = Math.exp(-Math.max(0, day - 18) / 48);
  const steroid = clamp(24 + 59 * steroidFast * steroidFade, 22, 84);

  // 3) Rest ("单纯休息"): modest plateau (~37-39) gently tapering to ~32 by M12
  const restRise = 1 - Math.exp(-day / 16);
  const restFade = 0.56 + 0.44 * Math.exp(-Math.max(0, day - 28) / 120);
  const rest = clamp(24 + 15 * restRise * restFade, 24, 40);

  // 4) Hyaluronic Acid ("玻璃酸钠"): smooth lubrication peak M1-2, tapers gently to floor strictly > rest
  const haRise = 1 - Math.exp(-day / 11);
  const haTail = Math.exp(-Math.max(0, day - 45) / 145);
  const haTarget = tune.haFloor + (tune.haPeak - tune.haFloor) * haTail;
  const ha = clamp(24 + (haTarget - 24) * haRise, 24, 70);

  // 5) Hypertonic Dextrose Prolotherapy ("高渗葡萄糖"): clearly separated ~20-26 pts below PRP
  const proloDip = -6.0 * Math.exp(-Math.pow((day - 2.6) / 2.2, 2));
  const proloRise = 1 / (1 + Math.exp(-(day - 28) / 13)) - 1 / (1 + Math.exp(28 / 13));
  const proloNorm = proloRise / (1 - 1 / (1 + Math.exp(28 / 13)));
  const proloDecay = Math.max(0, day - 180) / 210;
  const prolotherapy = clamp(24 + (tune.proloPeak - 24) * proloNorm - 4.5 * proloDecay + proloDip, 15, 68);

  let phase: HealingPhaseId = 'activation';
  let phaseTitle = '第一阶段 · 激活与支架期（0–7 天）';
  let phaseSubtitle = '生长因子与抗炎因子释放，纤维蛋白网搭接部分撕裂间隙（前几天轻微酸胀属正常）。';

  if (day > 7 && day <= 45) {
    phase = 'proliferation';
    phaseTitle = '第二阶段 · 抗炎与增殖期（2–6 周）';
    phaseSubtitle = '慢性炎症下降，微血管与修复细胞沿支架长入，约第 4 周起改善幅度逐步超越短期激素封闭。';
  } else if (day > 45) {
    phase = 'remodeling';
    phaseTitle = '第三阶段 · 胶原重塑期（2–12 月）';
    phaseSubtitle = '支架有序吸收，I 型胶原沿力学方向排列成熟，3–6 个月达峰并可持续 6–12 个月以上。';
  }

  return {
    day,
    phase,
    phaseTitle,
    phaseSubtitle,
    prp: Number(prp.toFixed(1)),
    steroid: Number(steroid.toFixed(1)),
    ha: Number(ha.toFixed(1)),
    prolotherapy: Number(prolotherapy.toFixed(1)),
    rest: Number(rest.toFixed(1)),
    growthFactors: Number(growthFactors.toFixed(1)),
    inflammation: Number(inflammation.toFixed(1)),
    fibrinScaffold: Number(fibrinScaffold.toFixed(1)),
    tissueStrength: Number(tissueStrength.toFixed(1)),
  };
}
