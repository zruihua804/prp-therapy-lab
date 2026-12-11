import React, { useState } from 'react';
import { Activity, Microscope, Zap } from 'lucide-react';
import {
  PROLO_MODES,
  PROLO_SESSIONS,
  evaluatePitMetrics,
  evaluateProloMetrics,
  type ProloMode,
} from '../../data/proloData';
import { INDICATIONS, type IndicationId } from '../../data/prpData';
import type { MechViewMode } from '../../three/PrpSceneEngine';
import { EfficacyChart } from '../EfficacyChart';

interface ProloLabPanelProps {
  mode: ProloMode;
  onChangeMode: (m: ProloMode) => void;
  sessionProgress: number;
  onChangeSessionProgress: (p: number) => void;
  stressTest: boolean;
  onToggleStressTest: () => void;
  viewMode: MechViewMode;
  onChangeViewMode: (vm: MechViewMode) => void;
  curveIndicationId: IndicationId;
  onSelectCurveIndication: (id: IndicationId) => void;
}

export const ProloLabPanel: React.FC<ProloLabPanelProps> = ({
  mode,
  onChangeMode,
  sessionProgress,
  onChangeSessionProgress,
  stressTest,
  onToggleStressTest,
  viewMode,
  onChangeViewMode,
  curveIndicationId,
  onSelectCurveIndication,
}) => {
  const [showBioSubcurves, setShowBioSubcurves] = useState(false);

  const proloMetrics = evaluateProloMetrics(sessionProgress);
  const pitMetrics = evaluatePitMetrics(sessionProgress);
  const modeMeta = PROLO_MODES[mode];

  const proloCurveChoices = INDICATIONS.filter((ind) =>
    ['ligament', 'si_joint', 'facet', 'plantar_fascia', 'tendon'].includes(ind.id)
  );

  return (
    <>
      <div className="card card-highlight" style={{ gap: 8 }}>
        <div className="section-header">
          <div className="section-title">
            <Zap size={15} style={{ color: '#2dd4bf' }} />
            <span>葡萄糖浓度与作用原理</span>
          </div>
          <span className="badge" style={{ background: 'rgba(45, 212, 191, 0.16)', color: '#2dd4bf' }}>
            {modeMeta.concentration}
          </span>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${mode === 'hypertonic' ? 'active' : ''}`}
            onClick={() => onChangeMode('hypertonic')}
          >
            12.5%–25% 高渗加固
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'pit5' ? 'active' : ''}`}
            onClick={() => onChangeMode('pit5')}
          >
            5% 神经水分离 (PIT)
          </button>
        </div>

        <div className="muted-copy" style={{ fontSize: 11.6 }}>
          {modeMeta.subtitle}
        </div>

        {mode === 'hypertonic' ? (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button
                type="button"
                className={`btn-pill ${stressTest ? 'active' : ''}`}
                style={{ justifyContent: 'center', fontSize: 11.4 }}
                onClick={onToggleStressTest}
              >
                <Activity size={13} />
                {stressTest ? '应力晃动测试：开' : '应力晃动测试：关'}
              </button>
              <button
                type="button"
                className={`btn-pill ${viewMode === 'micro' ? 'accent-active' : ''}`}
                style={{ justifyContent: 'center', fontSize: 11.4 }}
                onClick={() => onChangeViewMode(viewMode === 'micro' ? 'macro' : 'micro')}
              >
                <Microscope size={13} />
                {viewMode === 'micro' ? '返回应力台' : '微观渗透信号'}
              </button>
            </div>

            <div className="slider-row" style={{ gap: 4 }}>
              <div className="slider-header">
                <span>累积疗程步进（通常 3–4 次）</span>
                <span style={{ color: '#2dd4bf' }}>{Math.round(sessionProgress * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.005}
                value={sessionProgress}
                onChange={(e) => onChangeSessionProgress(parseFloat(e.target.value))}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
              {PROLO_SESSIONS.map((s) => (
                <button
                  key={s.index}
                  type="button"
                  className={`hud-btn ${Math.abs(s.progress - sessionProgress) <= 0.11 ? 'active' : ''}`}
                  style={{
                    border: '1px solid var(--border)',
                    padding: '4px 3px',
                    fontSize: 10.6,
                    justifyContent: 'center',
                  }}
                  onClick={() => onChangeSessionProgress(s.progress)}
                >
                  {s.shortLabel}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="slider-row" style={{ gap: 5 }}>
            <div className="slider-header">
              <span>超声下水分离推进度</span>
              <span style={{ color: 'var(--accent)' }}>{Math.round(sessionProgress * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.005}
              value={sessionProgress}
              onChange={(e) => onChangeSessionProgress(parseFloat(e.target.value))}
            />
          </div>
        )}
      </div>

      {mode === 'hypertonic' ? (
        <>
          <div className="card" style={{ gap: 8 }}>
            <div className="section-header">
              <strong style={{ fontSize: 12.6 }}>{proloMetrics.phaseTitle}</strong>
              <span className="badge emerald">力学收紧</span>
            </div>
            <div className="body-copy" style={{ fontSize: 11.8 }}>
              {proloMetrics.phaseSubtitle}
            </div>
            <div className="metrics-row">
              <div className="metric-box">
                <div className="metric-label">韧带紧致度</div>
                <div className="metric-val" style={{ color: '#2dd4bf' }}>
                  {proloMetrics.tightness.toFixed(0)} / 100
                </div>
              </div>
              <div className="metric-box">
                <div className="metric-label">异常晃动度</div>
                <div
                  className="metric-val"
                  style={{ color: proloMetrics.laxityWobble > 45 ? 'var(--red)' : 'var(--emerald)' }}
                >
                  {proloMetrics.laxityWobble.toFixed(0)} / 100
                </div>
              </div>
              <div className="metric-box">
                <div className="metric-label">止点耐受力</div>
                <div className="metric-val" style={{ color: 'var(--gold)' }}>
                  {proloMetrics.enthesisStrength.toFixed(0)} / 100
                </div>
              </div>
            </div>
          </div>

          <EfficacyChart
            indicationId={curveIndicationId}
            selectedDay={proloMetrics.mappedDay}
            onSelectDay={(d) => onChangeSessionProgress(Math.max(0, Math.min(1, d / 120)))}
            showBioSubcurves={showBioSubcurves}
            onToggleBioSubcurves={() => setShowBioSubcurves((v) => !v)}
            defaultShowProlotherapy
            headerExtra={
              <select
                className="chart-ind-select"
                aria-label="高渗葡萄糖疗效对比部位"
                value={curveIndicationId}
                onChange={(e) => onSelectCurveIndication(e.target.value as IndicationId)}
              >
                {proloCurveChoices.map((ind) => (
                  <option key={ind.id} value={ind.id}>
                    {ind.shortName}
                  </option>
                ))}
              </select>
            }
          />
        </>
      ) : (
        <div className="card" style={{ gap: 8 }}>
          <div className="section-header">
            <strong style={{ fontSize: 12.8 }}>{pitMetrics.phaseTitle}</strong>
            <span className="badge">无激素松解</span>
          </div>
          <div className="body-copy" style={{ fontSize: 12 }}>
            {pitMetrics.phaseSubtitle}
          </div>
          <div className="metrics-row">
            <div className="metric-box">
              <div className="metric-label">神经通道间隙</div>
              <div className="metric-val" style={{ color: 'var(--accent)' }}>
                {pitMetrics.tunnelSpace.toFixed(0)} / 100
              </div>
            </div>
            <div className="metric-box">
              <div className="metric-label">痛觉放电</div>
              <div
                className="metric-val"
                style={{ color: pitMetrics.nerveFiring > 45 ? 'var(--red)' : 'var(--emerald)' }}
              >
                {pitMetrics.nerveFiring.toFixed(0)} / 100
              </div>
            </div>
            <div className="metric-box">
              <div className="metric-label">筋膜卡压度</div>
              <div
                className="metric-val"
                style={{ color: pitMetrics.fasciaTension > 50 ? 'var(--gold)' : 'var(--emerald)' }}
              >
                {pitMetrics.fasciaTension.toFixed(0)} / 100
              </div>
            </div>
          </div>
          <div className="muted-copy" style={{ fontSize: 11.6 }}>
            5% 等渗溶液贴近神经外侧行筋膜水分离，不引起渗透性酸胀或神经刺激，当天即可缓解卡压灼麻感。
          </div>
        </div>
      )}
    </>
  );
};
