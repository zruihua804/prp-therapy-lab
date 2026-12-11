import { describe, expect, it } from 'vitest';
import { TREATMENT_MODALITIES } from '../data/modalities';
import {
  HA_CHAPTER_META,
  HA_INDICATIONS,
  HA_MECHANISM_PILLARS,
  HA_PROCEDURE_STAGES,
  evaluateHaMetricsAtDay,
} from '../data/haData';
import {
  PROLO_CHAPTER_META,
  PROLO_CONCENTRATIONS,
  PROLO_MECHANISM_PILLARS,
  PROLO_PREP_STAGES,
  PROLO_SITES,
  evaluateProloMetricsAtDay,
} from '../data/proloData';
import {
  STEROID_CHAPTER_META,
  STEROID_FORMULA_SPEC,
  STEROID_MECHANISM_PILLARS,
  STEROID_PREP_STAGES,
  STEROID_SITES,
  evaluateSteroidMetricsAtDay,
} from '../data/steroidData';
import {
  CENTRIFUGAL_LAYERS,
  CHAPTER_META,
  INDICATIONS,
  MECHANISM_PILLARS,
  PATIENT_FAQS,
  PREP_STAGES,
} from '../data/prpData';
import { dayToProgress, evaluateEfficacyAtDay, formatDayLabel, progressToDay } from '../model/efficacyModel';

describe('PRP Efficacy Model, Modalities & Clinical Data', () => {
  it('exposes PRP, HA, Steroid & Prolotherapy all as active modalities', () => {
    const ids = TREATMENT_MODALITIES.map((m) => m.id);
    expect(ids).toEqual(['prp', 'ha', 'steroid', 'prolotherapy']);
    expect(TREATMENT_MODALITIES.find((m) => m.id === 'prp')?.status).toBe('active');
    expect(TREATMENT_MODALITIES.find((m) => m.id === 'ha')?.status).toBe('active');
    expect(TREATMENT_MODALITIES.find((m) => m.id === 'steroid')?.status).toBe('active');
    expect(TREATMENT_MODALITIES.find((m) => m.id === 'prolotherapy')?.status).toBe('active');
    expect(TREATMENT_MODALITIES.filter((m) => m.status === 'planned')).toHaveLength(0);
  });

  it('covers Steroid 3 chapters, 1+2+2 mL formula, PTT crystal flare & rehab window, and 6 sites including Morton neuroma', () => {
    expect(STEROID_CHAPTER_META.map((c) => c.id)).toEqual([
      'steroid_prep',
      'steroid_mechanism',
      'steroid_sites',
    ]);
    expect(STEROID_PREP_STAGES).toHaveLength(3);
    expect(STEROID_MECHANISM_PILLARS).toHaveLength(4);
    expect(
      STEROID_FORMULA_SPEC.betamethasoneMl + STEROID_FORMULA_SPEC.lidocaineMl + STEROID_FORMULA_SPEC.salineMl
    ).toBe(STEROID_FORMULA_SPEC.totalMl);
    expect(STEROID_SITES.map((s) => s.id)).toEqual([
      'ptt_tenosynovitis',
      'de_quervain',
      'subacromial_bursitis',
      'knee_synovitis',
      'morton_neuroma',
      'trochanteric_bursitis',
    ]);
    const day0 = evaluateSteroidMetricsAtDay(0);
    const day1 = evaluateSteroidMetricsAtDay(1);
    const day14 = evaluateSteroidMetricsAtDay(14);
    expect(day1.crystalFlareRisk).toBeGreaterThan(20);
    expect(day14.rehabWindowActive).toBe(true);
    expect(day14.painRelief).toBeGreaterThan(75);
    expect(day14.inflammationLevel).toBeLessThan(day0.inflammationLevel - 45);
  });

  it('covers pure hypertonic Prolotherapy 3 chapters, concentration specs, 6 ligament/tendon sites, and day metrics', () => {
    expect(PROLO_CHAPTER_META.map((c) => c.id)).toEqual([
      'prolo_prep',
      'prolo_mechanism',
      'prolo_sites',
    ]);
    expect(PROLO_PREP_STAGES).toHaveLength(3);
    expect(PROLO_MECHANISM_PILLARS).toHaveLength(4);
    expect(PROLO_CONCENTRATIONS['12.5'].dextrose50Ml + PROLO_CONCENTRATIONS['12.5'].salineLidoMl).toBeCloseTo(10, 5);
    expect(PROLO_CONCENTRATIONS['15'].dextrose50Ml + PROLO_CONCENTRATIONS['15'].salineLidoMl).toBeCloseTo(10, 5);
    expect(PROLO_CONCENTRATIONS['25'].dextrose50Ml + PROLO_CONCENTRATIONS['25'].salineLidoMl).toBeCloseTo(10, 5);
    expect(PROLO_SITES.map((s) => s.id)).toEqual([
      'ankle_laxity',
      'achilles_tendon',
      'knee_mcl',
      'si_ligament',
      'lumbar_ligament',
      'plantar_enthesis',
    ]);
    const early = evaluateProloMetricsAtDay(3);
    const late = evaluateProloMetricsAtDay(180);
    expect(early.fibroblastActivity).toBeGreaterThan(20);
    expect(late.tightness).toBeGreaterThan(early.tightness + 35);
    expect(late.stability).toBeGreaterThan(early.stability + 35);
    expect(evaluateProloMetricsAtDay(365).stability).toBeGreaterThanOrEqual(75);
  });

  it('covers HA chapters, stages, mechanism pillars, 6 clinic sites, and day metrics', () => {
    expect(HA_CHAPTER_META.map((c) => c.id)).toEqual(['ha_procedure', 'ha_mechanism', 'ha_indications']);
    expect(HA_PROCEDURE_STAGES).toHaveLength(3);
    expect(HA_MECHANISM_PILLARS).toHaveLength(4);
    expect(HA_INDICATIONS.map((i) => i.id)).toEqual([
      'knee_ia',
      'ankle_ia',
      'subacromial_bursa',
      'trochanteric_bursa',
      'peritendinous',
      'periligamentous',
    ]);
    const d0 = evaluateHaMetricsAtDay(0);
    const d28 = evaluateHaMetricsAtDay(28);
    expect(d28.lubrication).toBeGreaterThan(d0.lubrication);
    expect(d28.irritation).toBeLessThan(d0.irritation);
  });

  it('covers all 9 sports-medicine clinic indications with concise clinical and untreated outcomes', () => {
    const ids = INDICATIONS.map((i) => i.id);
    expect(ids).toEqual([
      'ligament',
      'tendon',
      'muscle',
      'cartilage',
      'meniscus',
      'plantar_fascia',
      'patellar_tendon',
      'facet',
      'si_joint',
    ]);
    for (const item of INDICATIONS) {
      expect(item.name.length).toBeGreaterThan(2);
      expect(item.summary.length).toBeGreaterThan(15);
      expect(item.untreatedOutcome.length).toBeGreaterThan(10);
      expect(item.coursePlan.length).toBeGreaterThan(5);
    }
  });

  it('uses unified 3-chapter navigation and includes prep stages, centrifugal layers, mechanism pillars, and FAQs', () => {
    expect(CHAPTER_META.map((c) => c.id)).toEqual(['preparation', 'mechanism', 'indications']);
    expect(PREP_STAGES).toHaveLength(4);
    expect(CENTRIFUGAL_LAYERS).toHaveLength(3);
    expect(MECHANISM_PILLARS).toHaveLength(4);
    expect(PATIENT_FAQS.length).toBeGreaterThanOrEqual(4);
  });

  it('maps progress [0, 1] monotonically to clinical days [0, 365] and round-trips landmarks', () => {
    expect(progressToDay(0)).toBe(0);
    expect(progressToDay(1)).toBe(365);

    let prevDay = -1;
    for (let i = 0; i <= 40; i++) {
      const p = i / 40;
      const d = progressToDay(p);
      expect(d).toBeGreaterThanOrEqual(prevDay);
      prevDay = d;
    }

    for (const landmark of [0, 3, 7, 14, 28, 60, 90, 180, 365]) {
      const p = dayToProgress(landmark);
      expect(progressToDay(p)).toBe(landmark);
    }
  });

  it('captures PRP vs steroid, HA, and prolotherapy clinical dynamics across all 6 indications', () => {
    for (const ind of INDICATIONS) {
      const day3 = evaluateEfficacyAtDay(3, ind.id);
      const day90 = evaluateEfficacyAtDay(90, ind.id);
      const day180 = evaluateEfficacyAtDay(180, ind.id);
      const day365 = evaluateEfficacyAtDay(365, ind.id);

      expect(day3.steroid).toBeGreaterThan(day3.prp);
      expect(day3.phase).toBe('activation');
      expect(day3.growthFactors).toBeGreaterThan(45);

      expect(day90.phase).toBe('remodeling');
      expect(day90.prp).toBeGreaterThan(day90.steroid + 20);
      expect(day180.prp).toBeGreaterThan(day180.steroid + 30);
      expect(day365.prp).toBeGreaterThan(day365.steroid + 35);
      // Clear clinical separation between PRP and hypertonic prolotherapy
      expect(day90.prp).toBeGreaterThanOrEqual(day90.prolotherapy + 18);
      expect(day180.prp).toBeGreaterThanOrEqual(day180.prolotherapy + 20);
      expect(day365.prp).toBeGreaterThanOrEqual(day365.prolotherapy + 18);
      // Hyaluronic acid remains consistently above conservative rest through 12 months
      const day60 = evaluateEfficacyAtDay(60, ind.id);
      expect(day60.ha).toBeGreaterThan(day60.rest);
      expect(day180.ha).toBeGreaterThan(day180.rest);
      expect(day365.ha).toBeGreaterThan(day365.rest);
      expect(day180.tissueStrength).toBeGreaterThan(day3.tissueStrength + 30);
      expect(day180.inflammation).toBeLessThan(day3.inflammation - 35);
    }
  });

  it('formats day labels smoothly across days, weeks, and months', () => {
    expect(formatDayLabel(0)).toContain('注射当日');
    expect(formatDayLabel(5)).toBe('第 5 天');
    expect(formatDayLabel(21)).toContain('周');
    expect(formatDayLabel(90)).toContain('个月');
  });
});
