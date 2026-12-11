import { describe, expect, it } from 'vitest';
import { TREATMENT_MODALITIES } from '../data/modalities';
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
  it('exposes PRP plus reserved clinic injection modality ports (HA, Steroid, Prolotherapy)', () => {
    const ids = TREATMENT_MODALITIES.map((m) => m.id);
    expect(ids).toEqual(['prp', 'ha', 'steroid', 'prolotherapy']);
    expect(TREATMENT_MODALITIES.find((m) => m.id === 'prp')?.status).toBe('active');
    expect(TREATMENT_MODALITIES.filter((m) => m.status === 'planned')).toHaveLength(3);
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
