import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  HelpCircle,
  Microscope,
  Moon,
  Sun,
} from 'lucide-react';
import { TREATMENT_MODALITIES, type TreatmentModalityId } from './data/modalities';
import {
  CHAPTER_META,
  INDICATIONS,
  PREP_STAGES,
  type ChapterId,
  type IndicationId,
  type MechanismLayerId,
  type PrpFormulation,
} from './data/prpData';
import {
  HA_CHAPTER_META,
  HA_INDICATIONS,
  HA_PROCEDURE_STAGES,
  evaluateHaMetricsAtDay,
  type HaChapterId,
  type HaFormulation,
  type HaIndicationId,
  type HaLayerId,
} from './data/haData';
import {
  PROLO_CHAPTER_META,
  PROLO_CONCENTRATIONS,
  PROLO_PREP_STAGES,
  PROLO_SITES,
  evaluateProloMetricsAtDay,
  type ProloChapterId,
  type ProloConcentration,
  type ProloLayerId,
  type ProloSiteId,
} from './data/proloData';
import {
  STEROID_CHAPTER_META,
  STEROID_PREP_STAGES,
  STEROID_SITES,
  evaluateSteroidMetricsAtDay,
  type SteroidChapterId,
  type SteroidLayerId,
  type SteroidSiteId,
} from './data/steroidData';
import { dayToProgress, evaluateEfficacyAtDay, formatDayLabel, progressToDay } from './model/efficacyModel';
import {
  PrpSceneEngine,
  type CameraPreset,
  type IndicationViewMode,
  type MechViewMode,
} from './three/PrpSceneEngine';
import { ViewportHud } from './components/ViewportHud';
import { InspectCard } from './components/InspectCard';
import { UltrasoundMonitor } from './components/UltrasoundMonitor';
import { PreparationPanel } from './components/panels/PreparationPanel';
import { MechanismPanel } from './components/panels/MechanismPanel';
import { IndicationsPanel } from './components/panels/IndicationsPanel';
import { HaProcedurePanel } from './components/panels/HaProcedurePanel';
import { HaMechanismPanel } from './components/panels/HaMechanismPanel';
import { HaIndicationsPanel } from './components/panels/HaIndicationsPanel';
import { ProloPrepPanel } from './components/panels/ProloPrepPanel';
import { ProloMechanismPanel } from './components/panels/ProloMechanismPanel';
import { ProloSitesPanel } from './components/panels/ProloSitesPanel';
import { SteroidPrepPanel } from './components/panels/SteroidPrepPanel';
import { SteroidMechanismPanel } from './components/panels/SteroidMechanismPanel';
import { SteroidSitesPanel } from './components/panels/SteroidSitesPanel';
import { FaqEvidenceModal } from './components/FaqEvidenceModal';

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PrpSceneEngine | null>(null);

  const [modality, setModality] = useState<TreatmentModalityId>('prp');
  const modalityRef = useRef<TreatmentModalityId>('prp');
  modalityRef.current = modality;

  const [chapter, setChapter] = useState<ChapterId>('preparation');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [playing, setPlaying] = useState(true);
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [faqOpen, setFaqOpen] = useState(false);

  // PRP States
  const [prepProgress, setPrepProgress] = useState(0.36);
  const [formulation, setFormulation] = useState<PrpFormulation>('lp');
  const [mechViewMode, setMechViewMode] = useState<MechViewMode>('macro');
  const [mechLayers, setMechLayers] = useState<Record<MechanismLayerId, boolean>>({
    platelets: true,
    growthFactors: true,
    antiInflammatory: true,
    scaffold: true,
  });
  const [mechCompareMode, setMechCompareMode] = useState<'prp' | 'steroid'>('prp');
  const [timelineDay, setTimelineDay] = useState(28);
  const [curveIndicationId, setCurveIndicationId] = useState<IndicationId>('tendon');
  const [indicationId, setIndicationId] = useState<IndicationId>('ligament');
  const [indicationRepair, setIndicationRepair] = useState(0.58);
  const [showNeedleGuide, setShowNeedleGuide] = useState(true);
  const [indicationViewMode, setIndicationViewMode] = useState<IndicationViewMode>('split');

  // HA States (玻璃酸钠)
  const [haChapter, setHaChapter] = useState<HaChapterId>('ha_procedure');
  const [haPrepProgress, setHaPrepProgress] = useState(0.76);
  const [haFormulation, setHaFormulation] = useState<HaFormulation>('crosslinked');
  const [haViewMode, setHaViewMode] = useState<MechViewMode>('macro');
  const [haLayers, setHaLayers] = useState<Record<HaLayerId, boolean>>({
    viscoelastic: true,
    barrier: true,
    antiInflam: true,
    endogenous: true,
  });
  const [haCompareMode, setHaCompareMode] = useState<'ha' | 'untreated'>('ha');
  const [haTimelineDay, setHaTimelineDay] = useState(28);
  const [haCurveIndicationId, setHaCurveIndicationId] = useState<IndicationId>('cartilage');
  const [haIndicationId, setHaIndicationId] = useState<HaIndicationId>('knee_ia');
  const haIndRef = useRef<HaIndicationId>('knee_ia');
  haIndRef.current = haIndicationId;
  const [haIndicationRepair, setHaIndicationRepair] = useState(0.62);
  const [haShowNeedle, setHaShowNeedle] = useState(true);
  const [haIndicationViewMode, setHaIndicationViewMode] = useState<IndicationViewMode>('split');

  // Prolotherapy States (高渗葡萄糖)
  const [proloChapter, setProloChapter] = useState<ProloChapterId>('prolo_prep');
  const [proloPrepProgress, setProloPrepProgress] = useState(0.18);
  const [proloConcentration, setProloConcentration] = useState<ProloConcentration>('15');
  const [proloTimelineDay, setProloTimelineDay] = useState(28);
  const [proloLayers, setProloLayers] = useState<Record<ProloLayerId, boolean>>({
    osmotic: true,
    mildInflam: true,
    fibroblasts: true,
    collagen: true,
  });
  const [proloCompareMode, setProloCompareMode] = useState<'prolo' | 'steroid'>('prolo');
  const [proloStressTest, setProloStressTest] = useState(true);
  const [proloViewMode, setProloViewMode] = useState<MechViewMode>('macro');
  const [proloCurveIndicationId, setProloCurveIndicationId] = useState<IndicationId>('ligament');
  const [proloSiteId, setProloSiteId] = useState<ProloSiteId>('ankle_laxity');
  const proloSiteRef = useRef<ProloSiteId>('ankle_laxity');
  proloSiteRef.current = proloSiteId;
  const [proloSiteProgress, setProloSiteProgress] = useState(0.64);
  const [proloShowNeedle, setProloShowNeedle] = useState(true);
  const [proloSiteViewMode, setProloSiteViewMode] = useState<IndicationViewMode>('split');

  // Steroid States (类固醇 / 复方倍他米松)
  const [steroidChapter, setSteroidChapter] = useState<SteroidChapterId>('steroid_prep');
  const [steroidPrepProgress, setSteroidPrepProgress] = useState(0.18);
  const [steroidTimelineDay, setSteroidTimelineDay] = useState(14);
  const [steroidLayers, setSteroidLayers] = useState<Record<SteroidLayerId, boolean>>({
    crystals: true,
    cytokineBlock: true,
    effusionClear: true,
    rehabWindow: true,
  });
  const [steroidCompareMode, setSteroidCompareMode] = useState<'steroid' | 'untreated'>('steroid');
  const [steroidViewMode, setSteroidViewMode] = useState<MechViewMode>('macro');
  const [steroidCurveIndicationId, setSteroidCurveIndicationId] = useState<IndicationId>('tendon');
  const [steroidSiteId, setSteroidSiteId] = useState<SteroidSiteId>('ptt_tenosynovitis');
  const steroidSiteRef = useRef<SteroidSiteId>('ptt_tenosynovitis');
  steroidSiteRef.current = steroidSiteId;
  const [steroidSiteProgress, setSteroidSiteProgress] = useState(0.65);
  const [steroidShowNeedle, setSteroidShowNeedle] = useState(true);
  const [steroidSiteViewMode, setSteroidSiteViewMode] = useState<IndicationViewMode>('split');

  const [activePresetId, setActivePresetId] = useState('overview');

  const timelineSnap = useMemo(
    () => evaluateEfficacyAtDay(timelineDay, curveIndicationId),
    [timelineDay, curveIndicationId]
  );
  const haMetricsSnap = useMemo(() => evaluateHaMetricsAtDay(haTimelineDay), [haTimelineDay]);
  const proloMetricsSnap = useMemo(() => evaluateProloMetricsAtDay(proloTimelineDay), [proloTimelineDay]);
  const steroidMetricsSnap = useMemo(() => evaluateSteroidMetricsAtDay(steroidTimelineDay), [steroidTimelineDay]);

  const handleChangeMechViewMode = (nextMode: MechViewMode) => {
    setMechViewMode(nextMode);
    setInspectId(null);
    const presets = engineRef.current?.getCameraPresets('mechanism', indicationId, nextMode);
    if (presets && presets[0]) setActivePresetId(presets[0].id);
  };

  const handleChangeHaViewMode = (nextMode: MechViewMode) => {
    setHaViewMode(nextMode);
    setInspectId(null);
    const presets = engineRef.current?.getHaCameraPresets('ha_mechanism', haIndicationId, nextMode);
    if (presets && presets[0]) setActivePresetId(presets[0].id);
  };

  const handleChangeProloViewMode = (nextMode: MechViewMode) => {
    setProloViewMode(nextMode);
    setInspectId(null);
    const presets = engineRef.current?.getProloCameraPresets('prolo_mechanism', proloSiteId, nextMode);
    if (presets && presets[0]) setActivePresetId(presets[0].id);
  };

  const handleChangeSteroidViewMode = (nextMode: MechViewMode) => {
    setSteroidViewMode(nextMode);
    setInspectId(null);
    const presets = engineRef.current?.getSteroidCameraPresets('steroid_mechanism', steroidSiteId, nextMode);
    if (presets && presets[0]) setActivePresetId(presets[0].id);
  };

  useEffect(() => {
    document.body.classList.toggle('theme-light', theme === 'light');
    engineRef.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new PrpSceneEngine(
      el,
      {
        modality,
        chapter,
        prepProgress,
        formulation,
        mechViewMode,
        mechLayers,
        mechCompareMode,
        indicationId,
        indicationRepair,
        showNeedleGuide,
        indicationViewMode,
        timelineDay,
        timelinePhase: timelineSnap.phase,
        playing,
        haChapter,
        haPrepProgress,
        haFormulation,
        haViewMode,
        haLayers,
        haCompareMode,
        haIndicationId,
        haIndicationRepair,
        haShowNeedle,
        haIndicationViewMode,
        haTimelineDay,
        proloChapter,
        proloPrepProgress,
        proloConcentration,
        proloTimelineDay,
        proloLayers,
        proloCompareMode,
        proloStressTest,
        proloViewMode,
        proloSiteId,
        proloSiteProgress,
        proloShowNeedle,
        proloSiteViewMode,
        steroidChapter,
        steroidPrepProgress,
        steroidTimelineDay,
        steroidLayers,
        steroidCompareMode,
        steroidViewMode,
        steroidSiteId,
        steroidSiteProgress,
        steroidShowNeedle,
        steroidSiteViewMode,
      },
      (hitId) => setInspectId(hitId),
      (side) => {
        if (modalityRef.current === 'ha') {
          setHaIndicationViewMode((prev) =>
            prev === 'split' ? (side === 'left' ? 'treated' : 'untreated') : 'split'
          );
        } else if (modalityRef.current === 'prolotherapy') {
          setProloSiteViewMode((prev) =>
            prev === 'split' ? (side === 'left' ? 'treated' : 'untreated') : 'split'
          );
        } else if (modalityRef.current === 'steroid') {
          setSteroidSiteViewMode((prev) =>
            prev === 'split' ? (side === 'left' ? 'treated' : 'untreated') : 'split'
          );
        } else {
          setIndicationViewMode((prev) =>
            prev === 'split' ? (side === 'left' ? 'treated' : 'untreated') : 'split'
          );
        }
      },
      (nextMode) => {
        setMechViewMode(nextMode);
        setInspectId(null);
        const presets = engineRef.current?.getCameraPresets('mechanism', indicationId, nextMode);
        if (presets && presets[0]) setActivePresetId(presets[0].id);
      },
      (nextMode) => {
        setHaViewMode(nextMode);
        setInspectId(null);
        const presets = engineRef.current?.getHaCameraPresets('ha_mechanism', haIndRef.current, nextMode);
        if (presets && presets[0]) setActivePresetId(presets[0].id);
      },
      (nextMode) => {
        setProloViewMode(nextMode);
        setInspectId(null);
        const presets = engineRef.current?.getProloCameraPresets(
          'prolo_mechanism',
          proloSiteRef.current,
          nextMode
        );
        if (presets && presets[0]) setActivePresetId(presets[0].id);
      },
      (nextMode) => {
        setSteroidViewMode(nextMode);
        setInspectId(null);
        const presets = engineRef.current?.getSteroidCameraPresets(
          'steroid_mechanism',
          steroidSiteRef.current,
          nextMode
        );
        if (presets && presets[0]) setActivePresetId(presets[0].id);
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.updateParams({
      modality,
      chapter,
      prepProgress,
      formulation,
      mechViewMode,
      mechLayers,
      mechCompareMode,
      indicationId,
      indicationRepair,
      showNeedleGuide,
      indicationViewMode,
      timelineDay,
      timelinePhase: timelineSnap.phase,
      playing,
      haChapter,
      haPrepProgress,
      haFormulation,
      haViewMode,
      haLayers,
      haCompareMode,
      haIndicationId,
      haIndicationRepair,
      haShowNeedle,
      haIndicationViewMode,
      haTimelineDay,
      proloChapter,
      proloPrepProgress,
      proloConcentration,
      proloTimelineDay,
      proloLayers,
      proloCompareMode,
      proloStressTest,
      proloViewMode,
      proloSiteId,
      proloSiteProgress,
      proloShowNeedle,
      proloSiteViewMode,
      steroidChapter,
      steroidPrepProgress,
      steroidTimelineDay,
      steroidLayers,
      steroidCompareMode,
      steroidViewMode,
      steroidSiteId,
      steroidSiteProgress,
      steroidShowNeedle,
      steroidSiteViewMode,
    });
  }, [
    modality,
    chapter,
    prepProgress,
    formulation,
    mechViewMode,
    mechLayers,
    mechCompareMode,
    indicationId,
    indicationRepair,
    showNeedleGuide,
    indicationViewMode,
    timelineDay,
    timelineSnap.phase,
    playing,
    haChapter,
    haPrepProgress,
    haFormulation,
    haViewMode,
    haLayers,
    haCompareMode,
    haIndicationId,
    haIndicationRepair,
    haShowNeedle,
    haIndicationViewMode,
    haTimelineDay,
    proloChapter,
    proloPrepProgress,
    proloConcentration,
    proloTimelineDay,
    proloLayers,
    proloCompareMode,
    proloStressTest,
    proloViewMode,
    proloSiteId,
    proloSiteProgress,
    proloShowNeedle,
    proloSiteViewMode,
    steroidChapter,
    steroidPrepProgress,
    steroidTimelineDay,
    steroidLayers,
    steroidCompareMode,
    steroidViewMode,
    steroidSiteId,
    steroidSiteProgress,
    steroidShowNeedle,
    steroidSiteViewMode,
  ]);

  useEffect(() => {
    const inPrpMicro = modality === 'prp' && chapter === 'mechanism' && mechViewMode === 'micro';
    const inHaMicro = modality === 'ha' && haChapter === 'ha_mechanism' && haViewMode === 'micro';
    const inProloMicro =
      modality === 'prolotherapy' && proloChapter === 'prolo_mechanism' && proloViewMode === 'micro';
    const inSteroidMicro =
      modality === 'steroid' && steroidChapter === 'steroid_mechanism' && steroidViewMode === 'micro';
    if (!inPrpMicro && !inHaMicro && !inProloMicro && !inSteroidMicro) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inPrpMicro) handleChangeMechViewMode('macro');
        if (inHaMicro) handleChangeHaViewMode('macro');
        if (inProloMicro) handleChangeProloViewMode('macro');
        if (inSteroidMicro) handleChangeSteroidViewMode('macro');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modality, chapter, mechViewMode, haChapter, haViewMode, proloChapter, proloViewMode, steroidChapter, steroidViewMode]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      if (modality === 'prp') {
        if (chapter === 'preparation') {
          setPrepProgress((prev) => (prev >= 0.995 ? 0.02 : prev + 0.0045));
        } else if (chapter === 'mechanism') {
          setTimelineDay((prev) => {
            const p = dayToProgress(prev);
            const nextP = p >= 0.995 ? 0.0 : p + 0.0035;
            return progressToDay(nextP);
          });
        } else if (chapter === 'indications') {
          setIndicationRepair((prev) => (prev >= 0.995 ? 0.05 : prev + 0.0045));
        }
      } else if (modality === 'ha') {
        if (haChapter === 'ha_procedure') {
          setHaPrepProgress((prev) => (prev >= 0.995 ? 0.02 : prev + 0.0045));
        } else if (haChapter === 'ha_mechanism') {
          setHaTimelineDay((prev) => {
            const p = dayToProgress(prev);
            const nextP = p >= 0.995 ? 0.0 : p + 0.0035;
            return progressToDay(nextP);
          });
        } else if (haChapter === 'ha_indications') {
          setHaIndicationRepair((prev) => (prev >= 0.995 ? 0.05 : prev + 0.0045));
        }
      } else if (modality === 'prolotherapy') {
        if (proloChapter === 'prolo_prep') {
          setProloPrepProgress((prev) => (prev >= 0.995 ? 0.02 : prev + 0.0045));
        } else if (proloChapter === 'prolo_mechanism') {
          setProloTimelineDay((prev) => {
            const p = dayToProgress(prev);
            const nextP = p >= 0.995 ? 0.0 : p + 0.0035;
            return progressToDay(nextP);
          });
        } else if (proloChapter === 'prolo_sites') {
          setProloSiteProgress((prev) => (prev >= 0.995 ? 0.05 : prev + 0.0045));
        }
      } else if (modality === 'steroid') {
        if (steroidChapter === 'steroid_prep') {
          setSteroidPrepProgress((prev) => (prev >= 0.995 ? 0.02 : prev + 0.0045));
        } else if (steroidChapter === 'steroid_mechanism') {
          setSteroidTimelineDay((prev) => {
            const p = dayToProgress(prev);
            const nextP = p >= 0.995 ? 0.0 : p + 0.0035;
            return progressToDay(nextP);
          });
        } else if (steroidChapter === 'steroid_sites') {
          setSteroidSiteProgress((prev) => (prev >= 0.995 ? 0.05 : prev + 0.0045));
        }
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [playing, chapter, haChapter, proloChapter, steroidChapter, modality]);

  const cameraPresets = useMemo<CameraPreset[]>(() => {
    if (!engineRef.current) {
      return [{ id: 'overview', label: '全景视角', position: [0.3, 1.4, 7.2], target: [0, 0.2, 0] }];
    }
    if (modality === 'ha') {
      return engineRef.current.getHaCameraPresets(haChapter, haIndicationId, haViewMode);
    }
    if (modality === 'prolotherapy') {
      return engineRef.current.getProloCameraPresets(proloChapter, proloSiteId, proloViewMode);
    }
    if (modality === 'steroid') {
      return engineRef.current.getSteroidCameraPresets(steroidChapter, steroidSiteId, steroidViewMode);
    }
    return engineRef.current.getCameraPresets(chapter, indicationId, mechViewMode);
  }, [
    modality,
    chapter,
    indicationId,
    mechViewMode,
    haChapter,
    haIndicationId,
    haViewMode,
    proloChapter,
    proloSiteId,
    proloViewMode,
    steroidChapter,
    steroidSiteId,
    steroidViewMode,
  ]);

  const handleSelectModality = (nextMod: TreatmentModalityId) => {
    setModality(nextMod);
    setInspectId(null);
    if (nextMod === 'ha') {
      const presets = engineRef.current?.getHaCameraPresets(haChapter, haIndicationId, haViewMode);
      if (presets && presets[0]) setActivePresetId(presets[0].id);
    } else if (nextMod === 'prolotherapy') {
      const presets = engineRef.current?.getProloCameraPresets(proloChapter, proloSiteId, proloViewMode);
      if (presets && presets[0]) setActivePresetId(presets[0].id);
    } else if (nextMod === 'steroid') {
      const presets = engineRef.current?.getSteroidCameraPresets(steroidChapter, steroidSiteId, steroidViewMode);
      if (presets && presets[0]) setActivePresetId(presets[0].id);
    } else if (nextMod === 'prp') {
      const presets = engineRef.current?.getCameraPresets(chapter, indicationId, mechViewMode);
      if (presets && presets[0]) setActivePresetId(presets[0].id);
    }
  };

  const handleSelectChapter = (nextChapter: ChapterId) => {
    setChapter(nextChapter);
    setInspectId(null);
    if (nextChapter !== 'mechanism') setMechViewMode('macro');
    const targetMode = nextChapter === 'mechanism' ? mechViewMode : 'macro';
    const presets = engineRef.current?.getCameraPresets(nextChapter, indicationId, targetMode);
    if (presets && presets[0]) setActivePresetId(presets[0].id);
  };

  const handleSelectHaChapter = (nextChapter: HaChapterId) => {
    setHaChapter(nextChapter);
    setInspectId(null);
    if (nextChapter !== 'ha_mechanism') setHaViewMode('macro');
    const targetMode = nextChapter === 'ha_mechanism' ? haViewMode : 'macro';
    const presets = engineRef.current?.getHaCameraPresets(nextChapter, haIndicationId, targetMode);
    if (presets && presets[0]) setActivePresetId(presets[0].id);
  };

  const handleSelectProloChapter = (nextChapter: ProloChapterId) => {
    setProloChapter(nextChapter);
    setInspectId(null);
    if (nextChapter !== 'prolo_mechanism') setProloViewMode('macro');
    const targetMode = nextChapter === 'prolo_mechanism' ? proloViewMode : 'macro';
    const presets = engineRef.current?.getProloCameraPresets(nextChapter, proloSiteId, targetMode);
    if (presets && presets[0]) setActivePresetId(presets[0].id);
  };

  const handleSelectIndication = (nextId: IndicationId) => {
    setIndicationId(nextId);
    setInspectId(null);
    const presets = engineRef.current?.getCameraPresets('indications', nextId);
    if (presets && presets[0]) setActivePresetId(presets[0].id);
  };

  const handleSelectHaIndication = (nextId: HaIndicationId) => {
    setHaIndicationId(nextId);
    setInspectId(null);
    const presets = engineRef.current?.getHaCameraPresets('ha_indications', nextId);
    if (presets && presets[0]) setActivePresetId(presets[0].id);
  };

  const handleSelectProloSite = (nextId: ProloSiteId) => {
    setProloSiteId(nextId);
    setInspectId(null);
    const presets = engineRef.current?.getProloCameraPresets('prolo_sites', nextId);
    if (presets && presets[0]) setActivePresetId(presets[0].id);
  };

  const handleSelectSteroidChapter = (nextChapter: SteroidChapterId) => {
    setSteroidChapter(nextChapter);
    setInspectId(null);
    if (nextChapter !== 'steroid_mechanism') setSteroidViewMode('macro');
    const targetMode = nextChapter === 'steroid_mechanism' ? steroidViewMode : 'macro';
    const presets = engineRef.current?.getSteroidCameraPresets(nextChapter, steroidSiteId, targetMode);
    if (presets && presets[0]) setActivePresetId(presets[0].id);
  };

  const handleSelectSteroidSite = (nextId: SteroidSiteId) => {
    setSteroidSiteId(nextId);
    setInspectId(null);
    const presets = engineRef.current?.getSteroidCameraPresets('steroid_sites', nextId);
    if (presets && presets[0]) setActivePresetId(presets[0].id);
  };

  const captionTitle = useMemo(() => {
    if (modality === 'steroid') {
      if (steroidChapter === 'steroid_prep') {
        const st =
          STEROID_PREP_STAGES.find((s) => steroidPrepProgress >= s.tStart && steroidPrepProgress <= s.tEnd) ||
          STEROID_PREP_STAGES[STEROID_PREP_STAGES.length - 1];
        return `类固醇 (1+2+2 mL) · 第 ${st.stepNumber} 步 · ${st.title}`;
      }
      if (steroidChapter === 'steroid_mechanism') {
        if (steroidCompareMode === 'untreated') {
          return `${steroidViewMode === 'micro' ? '微观腱鞘渗出' : '胫后肌腱腱鞘'} · 未干预红肿渗出对照 · ${formatDayLabel(steroidTimelineDay)}`;
        }
        return `${steroidViewMode === 'micro' ? '微观腱鞘消炎与无痛滑动' : '足踝胫后肌腱腱鞘炎消炎'} · ${formatDayLabel(steroidTimelineDay)} · ${steroidMetricsSnap.phaseTitle}`;
      }
      const site = STEROID_SITES.find((s) => s.id === steroidSiteId) || STEROID_SITES[0];
      return site.name;
    }

    if (modality === 'prolotherapy') {
      if (proloChapter === 'prolo_prep') {
        const st =
          PROLO_PREP_STAGES.find((s) => proloPrepProgress >= s.tStart && proloPrepProgress <= s.tEnd) ||
          PROLO_PREP_STAGES[PROLO_PREP_STAGES.length - 1];
        const conc = PROLO_CONCENTRATIONS[proloConcentration];
        return `高渗葡萄糖 (${conc.shortLabel}) · 第 ${st.stepNumber} 步 · ${st.title}`;
      }
      if (proloChapter === 'prolo_mechanism') {
        if (proloCompareMode === 'steroid') {
          return `${proloViewMode === 'micro' ? '微观骨止点纤维' : '外踝 ATFL 韧带'} · 糖皮质激素对比 · ${formatDayLabel(proloTimelineDay)}`;
        }
        return `${proloViewMode === 'micro' ? '骨止点渗透压与胶原收紧' : '外踝 ATFL 松弛增生加固'} · ${formatDayLabel(proloTimelineDay)} · ${proloMetricsSnap.phaseTitle}`;
      }
      const site = PROLO_SITES.find((s) => s.id === proloSiteId) || PROLO_SITES[0];
      return site.name;
    }

    if (modality === 'ha') {
      if (haChapter === 'ha_procedure') {
        const st =
          HA_PROCEDURE_STAGES.find((s) => haPrepProgress >= s.tStart && haPrepProgress <= s.tEnd) ||
          HA_PROCEDURE_STAGES[HA_PROCEDURE_STAGES.length - 1];
        return `玻璃酸钠 · 第 ${st.stepNumber} 步 · ${st.title}`;
      }
      if (haChapter === 'ha_mechanism') {
        if (haCompareMode === 'untreated') {
          return `${haViewMode === 'micro' ? '微观摩擦界面' : '关节腔'} · 未干预干磨/粘连对照 · ${formatDayLabel(haTimelineDay)}`;
        }
        return `${haViewMode === 'micro' ? '玻璃酸钠分子滑动隔离' : '关节腔黏弹性缓冲'} · ${formatDayLabel(haTimelineDay)} · ${haMetricsSnap.phaseTitle}`;
      }
      const ind = HA_INDICATIONS.find((i) => i.id === haIndicationId) || HA_INDICATIONS[0];
      return ind.name;
    }

    if (chapter === 'preparation') {
      const stage =
        PREP_STAGES.find((s) => prepProgress >= s.tStart && prepProgress <= s.tEnd) ||
        PREP_STAGES[PREP_STAGES.length - 1];
      return `第 ${stage.stepNumber} 步 · ${stage.title}`;
    }
    if (chapter === 'mechanism') {
      if (mechCompareMode === 'steroid') {
        return `${mechViewMode === 'micro' ? '微观肌腱纤维' : '肩袖冈上肌腱'} · 糖皮质激素对比 · ${formatDayLabel(timelineDay)}`;
      }
      return `${mechViewMode === 'micro' ? '冈上肌腱纤维微观修复' : '肩袖冈上肌腱'} · ${formatDayLabel(timelineDay)} · ${timelineSnap.phaseTitle}`;
    }
    const ind = INDICATIONS.find((i) => i.id === indicationId) || INDICATIONS[0];
    return ind.name;
  }, [
    modality,
    proloChapter,
    proloPrepProgress,
    proloConcentration,
    proloCompareMode,
    proloViewMode,
    proloTimelineDay,
    proloSiteId,
    proloMetricsSnap,
    steroidChapter,
    steroidPrepProgress,
    steroidCompareMode,
    steroidViewMode,
    steroidTimelineDay,
    steroidSiteId,
    steroidMetricsSnap,
    haChapter,
    haPrepProgress,
    haCompareMode,
    haViewMode,
    haTimelineDay,
    haMetricsSnap,
    haIndicationId,
    chapter,
    prepProgress,
    mechCompareMode,
    mechViewMode,
    indicationId,
    timelineDay,
    timelineSnap,
  ]);

  const chapterIdx = CHAPTER_META.findIndex((c) => c.id === chapter);
  const prevChapter = chapterIdx > 0 ? CHAPTER_META[chapterIdx - 1] : null;
  const nextChapter = chapterIdx < CHAPTER_META.length - 1 ? CHAPTER_META[chapterIdx + 1] : null;

  const haChapterIdx = HA_CHAPTER_META.findIndex((c) => c.id === haChapter);
  const prevHaChapter = haChapterIdx > 0 ? HA_CHAPTER_META[haChapterIdx - 1] : null;
  const nextHaChapter = haChapterIdx < HA_CHAPTER_META.length - 1 ? HA_CHAPTER_META[haChapterIdx + 1] : null;

  const proloChapterIdx = PROLO_CHAPTER_META.findIndex((c) => c.id === proloChapter);
  const prevProloChapter = proloChapterIdx > 0 ? PROLO_CHAPTER_META[proloChapterIdx - 1] : null;
  const nextProloChapter =
    proloChapterIdx < PROLO_CHAPTER_META.length - 1 ? PROLO_CHAPTER_META[proloChapterIdx + 1] : null;

  const steroidChapterIdx = STEROID_CHAPTER_META.findIndex((c) => c.id === steroidChapter);
  const prevSteroidChapter = steroidChapterIdx > 0 ? STEROID_CHAPTER_META[steroidChapterIdx - 1] : null;
  const nextSteroidChapter =
    steroidChapterIdx < STEROID_CHAPTER_META.length - 1 ? STEROID_CHAPTER_META[steroidChapterIdx + 1] : null;

  const showPrpUsMonitor = modality === 'prp' && chapter === 'preparation' && prepProgress >= 0.74;
  const showHaUsMonitor = modality === 'ha' && haChapter === 'ha_procedure' && haPrepProgress >= 0.36;
  const showProloUsMonitor =
    modality === 'prolotherapy' && proloChapter === 'prolo_prep' && proloPrepProgress >= 0.34;
  const showSteroidUsMonitor =
    modality === 'steroid' && steroidChapter === 'steroid_prep' && steroidPrepProgress >= 0.34;

  const showPrpMechOverlay = modality === 'prp' && chapter === 'mechanism';
  const showHaMechOverlay = modality === 'ha' && haChapter === 'ha_mechanism';
  const showProloMechOverlay = modality === 'prolotherapy' && proloChapter === 'prolo_mechanism';
  const showSteroidMechOverlay = modality === 'steroid' && steroidChapter === 'steroid_mechanism';

  const showSplitOverlay =
    (modality === 'prp' && chapter === 'indications' && indicationViewMode === 'split') ||
    (modality === 'ha' && haChapter === 'ha_indications' && haIndicationViewMode === 'split') ||
    (modality === 'prolotherapy' && proloChapter === 'prolo_sites' && proloSiteViewMode === 'split') ||
    (modality === 'steroid' && steroidChapter === 'steroid_sites' && steroidSiteViewMode === 'split');

  const activeSplitViewMode =
    modality === 'ha'
      ? haIndicationViewMode
      : modality === 'prolotherapy'
      ? proloSiteViewMode
      : modality === 'steroid'
      ? steroidSiteViewMode
      : indicationViewMode;

  const showSoloOverlay =
    ((modality === 'prp' && chapter === 'indications') ||
      (modality === 'ha' && haChapter === 'ha_indications') ||
      (modality === 'prolotherapy' && proloChapter === 'prolo_sites') ||
      (modality === 'steroid' && steroidChapter === 'steroid_sites')) &&
    activeSplitViewMode !== 'split';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-icon">
            <Droplets size={17} />
          </div>
          <div>
            <div className="brand-title">运动医学微创注射 3D 图谱</div>
          </div>
        </div>

        {/* Modality Extension Ports (PRP, HA, Steroid & Prolotherapy all active) */}
        <div className="modality-bar" aria-label="注射方式选择">
          {TREATMENT_MODALITIES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`modality-btn ${modality === m.id ? 'active' : ''}`}
              onClick={() => handleSelectModality(m.id)}
              title={m.fullName}
            >
              <span>{m.shortLabel}</span>
              {m.status === 'planned' && <span className="modality-dot" />}
            </button>
          ))}
        </div>

        {modality === 'steroid' && (
          <nav className="chapter-stepper" aria-label="类固醇讲解章节">
            {STEROID_CHAPTER_META.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`step-pill ${steroidChapter === c.id ? 'active' : ''}`}
                onClick={() => handleSelectSteroidChapter(c.id)}
              >
                {c.shortTitle}
              </button>
            ))}
          </nav>
        )}

        {modality === 'prp' && (
          <nav className="chapter-stepper" aria-label="PRP 讲解章节">
            {CHAPTER_META.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`step-pill ${chapter === c.id ? 'active' : ''}`}
                onClick={() => handleSelectChapter(c.id)}
              >
                {c.shortTitle}
              </button>
            ))}
          </nav>
        )}

        {modality === 'ha' && (
          <nav className="chapter-stepper" aria-label="玻璃酸钠讲解章节">
            {HA_CHAPTER_META.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`step-pill ${haChapter === c.id ? 'active' : ''}`}
                onClick={() => handleSelectHaChapter(c.id)}
              >
                {c.shortTitle}
              </button>
            ))}
          </nav>
        )}

        {modality === 'prolotherapy' && (
          <nav className="chapter-stepper" aria-label="高渗葡萄糖讲解章节">
            {PROLO_CHAPTER_META.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`step-pill ${proloChapter === c.id ? 'active' : ''}`}
                onClick={() => handleSelectProloChapter(c.id)}
              >
                {c.shortTitle}
              </button>
            ))}
          </nav>
        )}

        <div className="topbar-actions">
          <button
            type="button"
            className="btn-pill"
            onClick={() => setFaqOpen(true)}
            title="治疗须知与参考文献"
          >
            <HelpCircle size={14} style={{ color: 'var(--gold)' }} />
            须知与禁忌
          </button>

          <button
            type="button"
            className="btn-pill"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title="切换深色/亮色主题"
            aria-label="切换主题"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>
      </header>

      <main className="workspace">
        <section className="viewport-pane">
          <div ref={mountRef} className="three-mount" />

          <ViewportHud
            presets={cameraPresets}
            activePresetId={activePresetId}
            onSelectPreset={(preset) => {
              setActivePresetId(preset.id);
              engineRef.current?.setCameraPreset(preset);
            }}
            onResetView={() => {
              if (modality === 'ha') {
                engineRef.current?.applyDefaultHaCamera(haChapter, haIndicationId, haViewMode);
              } else if (modality === 'prolotherapy') {
                engineRef.current?.applyDefaultProloCamera(proloChapter, proloSiteId, proloViewMode);
              } else if (modality === 'steroid') {
                engineRef.current?.applyDefaultSteroidCamera(steroidChapter, steroidSiteId, steroidViewMode);
              } else {
                engineRef.current?.applyDefaultCamera(chapter, indicationId, mechViewMode);
              }
              if (cameraPresets[0]) setActivePresetId(cameraPresets[0].id);
            }}
            playing={playing}
            onTogglePlay={() => setPlaying((p) => !p)}
            captionTitle={captionTitle}
            hintText={
              showPrpMechOverlay
                ? mechViewMode === 'micro'
                  ? '左键旋转 · 双击返回肩袖 · 点击细胞或纤维查看标注'
                  : '左键旋转 · 双击肩袖放大微观修复 · 点击查看标注'
                : showHaMechOverlay
                ? haViewMode === 'micro'
                  ? '左键旋转 · 双击返回关节 · 点击分子弹簧查看标注'
                  : '左键旋转 · 双击关节间隙放大分子滑动 · 点击查看标注'
                : showProloMechOverlay
                ? proloViewMode === 'micro'
                  ? '左键旋转 · 双击返回外踝关节 · 点击细胞或纤维查看标注'
                  : '左键旋转 · 双击外踝韧带放大微观止点 · 点击查看标注'
                : showSteroidMechOverlay
                ? steroidViewMode === 'micro'
                  ? '左键旋转 · 双击返回足踝内侧 · 点击微晶或腱鞘查看标注'
                  : '左键旋转 · 双击胫后肌腱鞘放大微观消炎 · 点击查看标注'
                : undefined
            }
            extraRightAction={
              showPrpMechOverlay ? (
                <button
                  type="button"
                  className={`btn-pill ${mechViewMode === 'micro' ? 'active' : ''}`}
                  onClick={() => handleChangeMechViewMode(mechViewMode === 'micro' ? 'macro' : 'micro')}
                >
                  <Microscope size={14} />
                  {mechViewMode === 'micro' ? '返回肩袖全景' : '微观纤维放大'}
                </button>
              ) : showHaMechOverlay ? (
                <button
                  type="button"
                  className={`btn-pill ${haViewMode === 'micro' ? 'active' : ''}`}
                  onClick={() => handleChangeHaViewMode(haViewMode === 'micro' ? 'macro' : 'micro')}
                >
                  <Microscope size={14} />
                  {haViewMode === 'micro' ? '返回关节缓冲' : '微观分子滑动'}
                </button>
              ) : showProloMechOverlay ? (
                <button
                  type="button"
                  className={`btn-pill ${proloViewMode === 'micro' ? 'active' : ''}`}
                  onClick={() => handleChangeProloViewMode(proloViewMode === 'micro' ? 'macro' : 'micro')}
                >
                  <Microscope size={14} />
                  {proloViewMode === 'micro' ? '返回外踝全景' : '微观止点放大'}
                </button>
              ) : showSteroidMechOverlay ? (
                <button
                  type="button"
                  className={`btn-pill ${steroidViewMode === 'micro' ? 'active' : ''}`}
                  onClick={() => handleChangeSteroidViewMode(steroidViewMode === 'micro' ? 'macro' : 'micro')}
                >
                  <Microscope size={14} />
                  {steroidViewMode === 'micro' ? '返回足踝全景' : '微观腱鞘放大'}
                </button>
              ) : undefined
            }
          />

          <UltrasoundMonitor
            prepProgress={
              modality === 'ha'
                ? haPrepProgress
                : modality === 'prolotherapy'
                ? proloPrepProgress
                : modality === 'steroid'
                ? steroidPrepProgress
                : prepProgress
            }
            visible={showPrpUsMonitor || showHaUsMonitor || showProloUsMonitor || showSteroidUsMonitor}
            mode={
              modality === 'ha'
                ? 'ha'
                : modality === 'prolotherapy'
                ? 'prolo'
                : modality === 'steroid'
                ? 'steroid'
                : 'prp'
            }
          />
          <InspectCard inspectId={inspectId} onClose={() => setInspectId(null)} />

          {showPrpMechOverlay && (
            <button
              type="button"
              className={`mech-mode-badge ${mechViewMode === 'micro' ? 'micro' : ''}`}
              onClick={() => handleChangeMechViewMode(mechViewMode === 'micro' ? 'macro' : 'micro')}
            >
              {mechViewMode === 'micro'
                ? '微观放大 · 双击或点此返回肩袖'
                : '双击冈上肌腱 · 放大微观修复'}
            </button>
          )}

          {showHaMechOverlay && (
            <button
              type="button"
              className={`mech-mode-badge ${haViewMode === 'micro' ? 'micro' : ''}`}
              onClick={() => handleChangeHaViewMode(haViewMode === 'micro' ? 'macro' : 'micro')}
            >
              {haViewMode === 'micro'
                ? '微观滑动 · 双击或点此返回关节'
                : '双击关节间隙 · 放大分子滑动'}
            </button>
          )}

          {showProloMechOverlay && (
            <button
              type="button"
              className={`mech-mode-badge ${proloViewMode === 'micro' ? 'micro' : ''}`}
              onClick={() => handleChangeProloViewMode(proloViewMode === 'micro' ? 'macro' : 'micro')}
            >
              {proloViewMode === 'micro'
                ? '微观止点 · 双击或点此返回外踝'
                : '双击外踝韧带 · 放大微观加固'}
            </button>
          )}

          {showSteroidMechOverlay && (
            <button
              type="button"
              className={`mech-mode-badge ${steroidViewMode === 'micro' ? 'micro' : ''}`}
              onClick={() => handleChangeSteroidViewMode(steroidViewMode === 'micro' ? 'macro' : 'micro')}
            >
              {steroidViewMode === 'micro'
                ? '微观腱鞘 · 双击或点此返回足踝'
                : '双击胫后肌腱鞘 · 放大微观消炎'}
            </button>
          )}

          {showSplitOverlay && (
            <>
              <div className="split-divider" />
              <div className="split-badge-left">
                {modality === 'ha'
                  ? '玻璃酸钠干预 · 双击放大'
                  : modality === 'prolotherapy'
                  ? '高渗葡萄糖干预 · 双击放大'
                  : modality === 'steroid'
                  ? '倍他米松消炎干预 · 双击放大'
                  : 'PRP 靶向干预 · 双击放大'}
              </div>
              <div className="split-badge-right">未干预 · 双击放大</div>
            </>
          )}

          {showSoloOverlay && (
            <button
              type="button"
              className={activeSplitViewMode === 'treated' ? 'split-badge-left' : 'split-badge-right'}
              style={{ pointerEvents: 'auto', cursor: 'pointer' }}
              onClick={() => {
                if (modality === 'ha') setHaIndicationViewMode('split');
                else if (modality === 'prolotherapy') setProloSiteViewMode('split');
                else if (modality === 'steroid') setSteroidSiteViewMode('split');
                else setIndicationViewMode('split');
              }}
            >
              {activeSplitViewMode === 'treated'
                ? modality === 'ha'
                  ? '玻璃酸钠干预（双击画面或点此返回双屏）'
                  : modality === 'prolotherapy'
                  ? '高渗葡萄糖干预（双击画面或点此返回双屏）'
                  : modality === 'steroid'
                  ? '倍他米松消炎干预（双击画面或点此返回双屏）'
                  : 'PRP 靶向干预（双击画面或点此返回双屏）'
                : '未干预 · 自然转归（双击画面或点此返回双屏）'}
            </button>
          )}
        </section>

        <aside className="side-panel">
          <div className="panel-scroll">
            {modality === 'steroid' ? (
              <>
                {steroidChapter === 'steroid_prep' && (
                  <SteroidPrepPanel
                    prepProgress={steroidPrepProgress}
                    onChangeProgress={(p) => {
                      setPlaying(false);
                      setSteroidPrepProgress(p);
                    }}
                  />
                )}

                {steroidChapter === 'steroid_mechanism' && (
                  <SteroidMechanismPanel
                    selectedDay={steroidTimelineDay}
                    onSelectDay={(d) => {
                      setPlaying(false);
                      setSteroidTimelineDay(d);
                    }}
                    curveIndicationId={steroidCurveIndicationId}
                    onSelectCurveIndication={setSteroidCurveIndicationId}
                    viewMode={steroidViewMode}
                    onChangeViewMode={handleChangeSteroidViewMode}
                    layers={steroidLayers}
                    onToggleLayer={(id) =>
                      setSteroidLayers((prev) => ({
                        ...prev,
                        [id]: !prev[id],
                      }))
                    }
                    compareMode={steroidCompareMode}
                    onChangeCompareMode={setSteroidCompareMode}
                  />
                )}

                {steroidChapter === 'steroid_sites' && (
                  <SteroidSitesPanel
                    siteId={steroidSiteId}
                    onSelectSite={handleSelectSteroidSite}
                    progress={steroidSiteProgress}
                    onChangeProgress={(p) => {
                      setPlaying(false);
                      setSteroidSiteProgress(p);
                    }}
                    showNeedleGuide={steroidShowNeedle}
                    onToggleNeedleGuide={() => setSteroidShowNeedle((v) => !v)}
                    viewMode={steroidSiteViewMode}
                    onChangeViewMode={setSteroidSiteViewMode}
                  />
                )}
              </>
            ) : modality === 'prolotherapy' ? (
              <>
                {proloChapter === 'prolo_prep' && (
                  <ProloPrepPanel
                    prepProgress={proloPrepProgress}
                    onChangeProgress={(p) => {
                      setPlaying(false);
                      setProloPrepProgress(p);
                    }}
                    concentration={proloConcentration}
                    onChangeConcentration={setProloConcentration}
                  />
                )}

                {proloChapter === 'prolo_mechanism' && (
                  <ProloMechanismPanel
                    selectedDay={proloTimelineDay}
                    onSelectDay={(d) => {
                      setPlaying(false);
                      setProloTimelineDay(d);
                    }}
                    curveIndicationId={proloCurveIndicationId}
                    onSelectCurveIndication={setProloCurveIndicationId}
                    viewMode={proloViewMode}
                    onChangeViewMode={handleChangeProloViewMode}
                    layers={proloLayers}
                    onToggleLayer={(id) =>
                      setProloLayers((prev) => ({
                        ...prev,
                        [id]: !prev[id],
                      }))
                    }
                    compareMode={proloCompareMode}
                    onChangeCompareMode={setProloCompareMode}
                    stressTest={proloStressTest}
                    onToggleStressTest={() => setProloStressTest((v) => !v)}
                  />
                )}

                {proloChapter === 'prolo_sites' && (
                  <ProloSitesPanel
                    siteId={proloSiteId}
                    onSelectSite={handleSelectProloSite}
                    progress={proloSiteProgress}
                    onChangeProgress={(p) => {
                      setPlaying(false);
                      setProloSiteProgress(p);
                    }}
                    showNeedleGuide={proloShowNeedle}
                    onToggleNeedleGuide={() => setProloShowNeedle((v) => !v)}
                    viewMode={proloSiteViewMode}
                    onChangeViewMode={setProloSiteViewMode}
                  />
                )}
              </>
            ) : modality === 'ha' ? (
              <>
                {haChapter === 'ha_procedure' && (
                  <HaProcedurePanel
                    prepProgress={haPrepProgress}
                    onChangeProgress={(p) => {
                      setPlaying(false);
                      setHaPrepProgress(p);
                    }}
                    formulation={haFormulation}
                    onChangeFormulation={setHaFormulation}
                  />
                )}

                {haChapter === 'ha_mechanism' && (
                  <HaMechanismPanel
                    selectedDay={haTimelineDay}
                    onSelectDay={(d) => {
                      setPlaying(false);
                      setHaTimelineDay(d);
                    }}
                    curveIndicationId={haCurveIndicationId}
                    onSelectCurveIndication={setHaCurveIndicationId}
                    viewMode={haViewMode}
                    onChangeViewMode={handleChangeHaViewMode}
                    layers={haLayers}
                    onToggleLayer={(id) => setHaLayers((prev) => ({ ...prev, [id]: !prev[id] }))}
                    compareMode={haCompareMode}
                    onChangeCompareMode={setHaCompareMode}
                  />
                )}

                {haChapter === 'ha_indications' && (
                  <HaIndicationsPanel
                    indicationId={haIndicationId}
                    onSelectIndication={handleSelectHaIndication}
                    repairProgress={haIndicationRepair}
                    onChangeRepair={(v) => {
                      setPlaying(false);
                      setHaIndicationRepair(v);
                    }}
                    showNeedleGuide={haShowNeedle}
                    onToggleNeedleGuide={() => setHaShowNeedle((v) => !v)}
                    viewMode={haIndicationViewMode}
                    onChangeViewMode={setHaIndicationViewMode}
                  />
                )}
              </>
            ) : (
              <>
                {chapter === 'preparation' && (
                  <PreparationPanel
                    prepProgress={prepProgress}
                    onChangeProgress={(p) => {
                      setPlaying(false);
                      setPrepProgress(p);
                    }}
                    formulation={formulation}
                    onChangeFormulation={setFormulation}
                  />
                )}

                {chapter === 'mechanism' && (
                  <MechanismPanel
                    selectedDay={timelineDay}
                    onSelectDay={(d) => {
                      setPlaying(false);
                      setTimelineDay(d);
                    }}
                    curveIndicationId={curveIndicationId}
                    onSelectCurveIndication={setCurveIndicationId}
                    viewMode={mechViewMode}
                    onChangeViewMode={handleChangeMechViewMode}
                    layers={mechLayers}
                    onToggleLayer={(id) => setMechLayers((prev) => ({ ...prev, [id]: !prev[id] }))}
                    compareMode={mechCompareMode}
                    onChangeCompareMode={setMechCompareMode}
                  />
                )}

                {chapter === 'indications' && (
                  <IndicationsPanel
                    indicationId={indicationId}
                    onSelectIndication={handleSelectIndication}
                    repairProgress={indicationRepair}
                    onChangeRepair={(v) => {
                      setPlaying(false);
                      setIndicationRepair(v);
                    }}
                    showNeedleGuide={showNeedleGuide}
                    onToggleNeedleGuide={() => setShowNeedleGuide((v) => !v)}
                    viewMode={indicationViewMode}
                    onChangeViewMode={setIndicationViewMode}
                  />
                )}
              </>
            )}
          </div>

          {modality === 'prp' && (
            <footer className="panel-footer">
              <button
                type="button"
                className="btn-pill"
                disabled={!prevChapter}
                style={{ opacity: prevChapter ? 1 : 0.45 }}
                onClick={() => prevChapter && handleSelectChapter(prevChapter.id)}
              >
                <ChevronLeft size={14} />
                {prevChapter ? prevChapter.shortTitle : '首页'}
              </button>

              <span style={{ fontSize: 11.2, color: 'var(--text-muted)' }}>
                {chapterIdx + 1} / {CHAPTER_META.length}
              </span>

              <button
                type="button"
                className="btn-pill active"
                disabled={!nextChapter}
                style={{ opacity: nextChapter ? 1 : 0.45 }}
                onClick={() => nextChapter && handleSelectChapter(nextChapter.id)}
              >
                {nextChapter ? nextChapter.shortTitle : '完成'}
                <ChevronRight size={14} />
              </button>
            </footer>
          )}

          {modality === 'ha' && (
            <footer className="panel-footer">
              <button
                type="button"
                className="btn-pill"
                disabled={!prevHaChapter}
                style={{ opacity: prevHaChapter ? 1 : 0.45 }}
                onClick={() => prevHaChapter && handleSelectHaChapter(prevHaChapter.id)}
              >
                <ChevronLeft size={14} />
                {prevHaChapter ? prevHaChapter.shortTitle : '首页'}
              </button>

              <span style={{ fontSize: 11.2, color: 'var(--text-muted)' }}>
                {haChapterIdx + 1} / {HA_CHAPTER_META.length}
              </span>

              <button
                type="button"
                className="btn-pill active"
                disabled={!nextHaChapter}
                style={{ opacity: nextHaChapter ? 1 : 0.45 }}
                onClick={() => nextHaChapter && handleSelectHaChapter(nextHaChapter.id)}
              >
                {nextHaChapter ? nextHaChapter.shortTitle : '完成'}
                <ChevronRight size={14} />
              </button>
            </footer>
          )}

          {modality === 'prolotherapy' && (
            <footer className="panel-footer">
              <button
                type="button"
                className="btn-pill"
                disabled={!prevProloChapter}
                style={{ opacity: prevProloChapter ? 1 : 0.45 }}
                onClick={() => prevProloChapter && handleSelectProloChapter(prevProloChapter.id)}
              >
                <ChevronLeft size={14} />
                {prevProloChapter ? prevProloChapter.shortTitle : '首页'}
              </button>

              <span style={{ fontSize: 11.2, color: 'var(--text-muted)' }}>
                {proloChapterIdx + 1} / {PROLO_CHAPTER_META.length}
              </span>

              <button
                type="button"
                className="btn-pill active"
                disabled={!nextProloChapter}
                style={{ opacity: nextProloChapter ? 1 : 0.45 }}
                onClick={() => nextProloChapter && handleSelectProloChapter(nextProloChapter.id)}
              >
                {nextProloChapter ? nextProloChapter.shortTitle : '完成'}
                <ChevronRight size={14} />
              </button>
            </footer>
          )}

          {modality === 'steroid' && (
            <footer className="panel-footer">
              <button
                type="button"
                className="btn-pill"
                disabled={!prevSteroidChapter}
                style={{ opacity: prevSteroidChapter ? 1 : 0.45 }}
                onClick={() => prevSteroidChapter && handleSelectSteroidChapter(prevSteroidChapter.id)}
              >
                <ChevronLeft size={14} />
                {prevSteroidChapter ? prevSteroidChapter.shortTitle : '首页'}
              </button>

              <span style={{ fontSize: 11.2, color: 'var(--text-muted)' }}>
                {steroidChapterIdx + 1} / {STEROID_CHAPTER_META.length}
              </span>

              <button
                type="button"
                className="btn-pill active"
                disabled={!nextSteroidChapter}
                style={{ opacity: nextSteroidChapter ? 1 : 0.45 }}
                onClick={() => nextSteroidChapter && handleSelectSteroidChapter(nextSteroidChapter.id)}
              >
                {nextSteroidChapter ? nextSteroidChapter.shortTitle : '完成'}
                <ChevronRight size={14} />
              </button>
            </footer>
          )}
        </aside>
      </main>

      <FaqEvidenceModal open={faqOpen} modality={modality} onClose={() => setFaqOpen(false)} />
    </div>
  );
};
