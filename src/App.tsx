import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  HelpCircle,
  Layers,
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
import { FaqEvidenceModal } from './components/FaqEvidenceModal';

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PrpSceneEngine | null>(null);

  const [modality, setModality] = useState<TreatmentModalityId>('prp');
  const [chapter, setChapter] = useState<ChapterId>('preparation');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [playing, setPlaying] = useState(true);
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [faqOpen, setFaqOpen] = useState(false);

  // Chapter 1: Preparation
  const [prepProgress, setPrepProgress] = useState(0.36);
  const [formulation, setFormulation] = useState<PrpFormulation>('lp');

  // Chapter 2: Unified Mechanism + Efficacy Curve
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

  // Chapter 3: Indications
  const [indicationId, setIndicationId] = useState<IndicationId>('ligament');
  const [indicationRepair, setIndicationRepair] = useState(0.58);
  const [showNeedleGuide, setShowNeedleGuide] = useState(true);
  const [indicationViewMode, setIndicationViewMode] = useState<IndicationViewMode>('split');

  const [activePresetId, setActivePresetId] = useState('overview');

  const timelineSnap = useMemo(
    () => evaluateEfficacyAtDay(timelineDay, curveIndicationId),
    [timelineDay, curveIndicationId]
  );

  const handleChangeMechViewMode = (nextMode: MechViewMode) => {
    setMechViewMode(nextMode);
    setInspectId(null);
    const presets = engineRef.current?.getCameraPresets('mechanism', indicationId, nextMode);
    if (presets && presets[0]) {
      setActivePresetId(presets[0].id);
    }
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
      },
      (hitId) => setInspectId(hitId),
      (side) => {
        setIndicationViewMode((prev) =>
          prev === 'split' ? (side === 'left' ? 'treated' : 'untreated') : 'split'
        );
      },
      (nextMode) => {
        setMechViewMode(nextMode);
        setInspectId(null);
        const presets = engineRef.current?.getCameraPresets('mechanism', indicationId, nextMode);
        if (presets && presets[0]) {
          setActivePresetId(presets[0].id);
        }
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
    });
  }, [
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
  ]);

  useEffect(() => {
    if (chapter !== 'mechanism' || mechViewMode !== 'micro') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleChangeMechViewMode('macro');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chapter, mechViewMode]);

  useEffect(() => {
    if (!playing || modality !== 'prp') return;
    const timer = window.setInterval(() => {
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
    }, 50);
    return () => window.clearInterval(timer);
  }, [playing, chapter, modality]);

  const cameraPresets = useMemo<CameraPreset[]>(() => {
    if (!engineRef.current) {
      return [{ id: 'overview', label: '全景视角', position: [0.3, 1.4, 7.2], target: [0, 0.2, 0] }];
    }
    return engineRef.current.getCameraPresets(chapter, indicationId, mechViewMode);
  }, [chapter, indicationId, mechViewMode]);

  const handleSelectChapter = (nextChapter: ChapterId) => {
    setChapter(nextChapter);
    setInspectId(null);
    if (nextChapter !== 'mechanism') {
      setMechViewMode('macro');
    }
    const targetMode = nextChapter === 'mechanism' ? mechViewMode : 'macro';
    const presets = engineRef.current?.getCameraPresets(nextChapter, indicationId, targetMode);
    if (presets && presets[0]) {
      setActivePresetId(presets[0].id);
    }
  };

  const handleSelectIndication = (nextId: IndicationId) => {
    setIndicationId(nextId);
    setInspectId(null);
    const presets = engineRef.current?.getCameraPresets('indications', nextId);
    if (presets && presets[0]) {
      setActivePresetId(presets[0].id);
    }
  };

  const captionTitle = useMemo(() => {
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
  }, [chapter, prepProgress, mechCompareMode, mechViewMode, indicationId, timelineDay, timelineSnap]);

  const chapterIdx = CHAPTER_META.findIndex((c) => c.id === chapter);
  const prevChapter = chapterIdx > 0 ? CHAPTER_META[chapterIdx - 1] : null;
  const nextChapter = chapterIdx < CHAPTER_META.length - 1 ? CHAPTER_META[chapterIdx + 1] : null;

  const activeModalityMeta = TREATMENT_MODALITIES.find((m) => m.id === modality) || TREATMENT_MODALITIES[0];
  const showUsMonitor = modality === 'prp' && chapter === 'preparation' && prepProgress >= 0.74;
  const showMechModeOverlay = modality === 'prp' && chapter === 'mechanism';
  const showSplitOverlay = modality === 'prp' && chapter === 'indications' && indicationViewMode === 'split';
  const showSoloOverlay = modality === 'prp' && chapter === 'indications' && indicationViewMode !== 'split';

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

        {/* Modality Extension Ports (PRP active + HA / Steroid / Prolotherapy ports) */}
        <div className="modality-bar" aria-label="注射方式选择">
          {TREATMENT_MODALITIES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`modality-btn ${modality === m.id ? 'active' : ''}`}
              onClick={() => setModality(m.id)}
              title={m.fullName}
            >
              <span>{m.shortLabel}</span>
              {m.status === 'planned' && <span className="modality-dot" />}
            </button>
          ))}
        </div>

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
              engineRef.current?.applyDefaultCamera(chapter, indicationId, mechViewMode);
              if (cameraPresets[0]) setActivePresetId(cameraPresets[0].id);
            }}
            playing={playing}
            onTogglePlay={() => setPlaying((p) => !p)}
            captionTitle={captionTitle}
            hintText={
              chapter === 'mechanism'
                ? mechViewMode === 'micro'
                  ? '左键旋转 · 双击返回肩袖 · 点击细胞或纤维查看标注'
                  : '左键旋转 · 双击肩袖放大微观修复 · 点击查看标注'
                : undefined
            }
            extraRightAction={
              showMechModeOverlay ? (
                <button
                  type="button"
                  className={`btn-pill ${mechViewMode === 'micro' ? 'active' : ''}`}
                  onClick={() => handleChangeMechViewMode(mechViewMode === 'micro' ? 'macro' : 'micro')}
                >
                  <Microscope size={14} />
                  {mechViewMode === 'micro' ? '返回肩袖全景' : '微观纤维放大'}
                </button>
              ) : undefined
            }
          />

          <UltrasoundMonitor prepProgress={prepProgress} visible={showUsMonitor} />
          <InspectCard inspectId={inspectId} onClose={() => setInspectId(null)} />

          {showMechModeOverlay && (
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

          {showSplitOverlay && (
            <>
              <div className="split-divider" />
              <div className="split-badge-left">PRP 靶向干预 · 双击放大</div>
              <div className="split-badge-right">未干预 · 双击放大</div>
            </>
          )}
          {showSoloOverlay && (
            <button
              type="button"
              className={indicationViewMode === 'treated' ? 'split-badge-left' : 'split-badge-right'}
              style={{ pointerEvents: 'auto', cursor: 'pointer' }}
              onClick={() => setIndicationViewMode('split')}
            >
              {indicationViewMode === 'treated'
                ? 'PRP 靶向干预（双击画面或点此返回双屏）'
                : '未干预 · 自然转归（双击画面或点此返回双屏）'}
            </button>
          )}
        </section>

        <aside className="side-panel">
          <div className="panel-scroll">
            {modality !== 'prp' ? (
              <div className="card card-highlight">
                <div className="section-header">
                  <div className="section-title">
                    <Layers size={15} style={{ color: 'var(--accent)' }} />
                    <span>{activeModalityMeta.fullName}</span>
                  </div>
                  <span className="badge">{activeModalityMeta.scopeTag}</span>
                </div>
                <div className="body-copy" style={{ fontSize: 12.5 }}>
                  {activeModalityMeta.briefNote}
                </div>
                <div className="muted-copy" style={{ fontSize: 11.8 }}>
                  <strong>主要定位：</strong>
                  {activeModalityMeta.primaryRole}
                </div>
                <button
                  type="button"
                  className="btn-pill active"
                  style={{ alignSelf: 'flex-start', marginTop: 4 }}
                  onClick={() => setModality('prp')}
                >
                  返回 PRP 3D 交互演示
                </button>
              </div>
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
        </aside>
      </main>

      <FaqEvidenceModal open={faqOpen} onClose={() => setFaqOpen(false)} />
    </div>
  );
};
