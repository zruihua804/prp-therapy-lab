import React, { useState } from 'react';
import { Layers, Microscope } from 'lucide-react';
import {
  PROLO_MECHANISM_PILLARS,
  evaluateProloMetricsAtDay,
  type ProloLayerId,
} from '../../data/proloData';
import { INDICATIONS, type IndicationId } from '../../data/prpData';
import {
  TIMELINE_LANDMARKS,
  dayToProgress,
  formatDayLabel,
  progressToDay,
} from '../../model/efficacyModel';
import type { MechViewMode } from '../../three/PrpSceneEngine';
import { EfficacyChart } from '../EfficacyChart';

interface ProloMechanismPanelProps {
  selectedDay: number;
  onSelectDay: (day: number) => void;
  curveIndicationId: IndicationId;
  onSelectCurveIndication: (id: IndicationId) => void;
  viewMode: MechViewMode;
  onChangeViewMode: (mode: MechViewMode) => void;
  layers: Record<ProloLayerId, boolean>;
  onToggleLayer: (id: ProloLayerId) => void;
  compareMode: 'prolo' | 'steroid';
  onChangeCompareMode: (m: 'prolo' | 'steroid') => void;
  stressTest: boolean;
  onToggleStressTest: () => void;
}

const PROLO_CURVE_INDICATIONS: IndicationId[] = [
  'ligament',
  'tendon',
  'plantar_fascia',
  'facet',
  'si_joint',
];

export const ProloMechanismPanel: React.FC<ProloMechanismPanelProps> = ({
  selectedDay,
  onSelectDay,
  curveIndicationId,
  onSelectCurveIndication,
  viewMode,
  onChangeViewMode,
  layers,
  onToggleLayer,
  compareMode,
  onChangeCompareMode,
  stressTest,
  onToggleStressTest,
}) => {
  const [showBioSubcurves, setShowBioSubcurves] = useState(false);

  const metrics = evaluateProloMetricsAtDay(selectedDay);
  const progress = dayToProgress(selectedDay);
  const curveChoices = INDICATIONS.filter((ind) => PROLO_CURVE_INDICATIONS.includes(ind.id));

  return (
    <>
      <div className="card card-highlight" style={{ gap: 8 }}>
        <div className="section-header">
          <div className="section-title">
            <Layers size={15} style={{ color: '#2dd4bf' }} />
            <span>外踝 ATFL 增生加固与疗效</span>
          </div>
          <span className="badge gold">{formatDayLabel(selectedDay)}</span>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${compareMode === 'prolo' ? 'active' : ''}`}
            onClick={() => onChangeCompareMode('prolo')}
          >
            高渗增生加固
          </button>
          <button
            type="button"
            className={`seg-btn ${compareMode === 'steroid' ? 'active' : ''}`}
            onClick={() => onChangeCompareMode('steroid')}
          >
            对比：糖皮质激素
          </button>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${viewMode === 'macro' ? 'active' : ''}`}
            onClick={() => onChangeViewMode('macro')}
          >
            踝关节宏观
          </button>
          <button
            type="button"
            className={`seg-btn ${viewMode === 'micro' ? 'active' : ''}`}
            onClick={() => onChangeViewMode('micro')}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
          >
            <Microscope size={13} />
            微观止点放大
          </button>
        </div>

        {viewMode === 'macro' && (
          <button
            type="button"
            className={`btn-pill ${stressTest ? 'accent-active' : ''}`}
            style={{ fontSize: 11.4, padding: '5px 10px', justifyContent: 'center' }}
            onClick={onToggleStressTest}
          >
            {stressTest ? '踝不稳应力测试：开启（观察距骨微晃）' : '踝不稳应力测试：静息位'}
          </button>
        )}

        <div className="slider-row" style={{ gap: 4 }}>
          <div className="slider-header">
            <span>疗效时间轴（0–12个月）</span>
            <span style={{ color: '#2dd4bf', fontSize: 11 }}>双击外踝韧带可放大微观</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.004}
            value={progress}
            onChange={(e) => onSelectDay(progressToDay(parseFloat(e.target.value)))}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {TIMELINE_LANDMARKS.map((lm) => (
            <button
              key={lm.day}
              type="button"
              className={`hud-btn ${Math.abs(lm.day - selectedDay) <= 2 ? 'active' : ''}`}
              style={{ border: '1px solid var(--border)', padding: '2px 6px', fontSize: 10.6 }}
              onClick={() => onSelectDay(lm.day)}
            >
              {lm.shortLabel}
            </button>
          ))}
        </div>
      </div>

      <EfficacyChart
        indicationId={curveIndicationId}
        selectedDay={selectedDay}
        onSelectDay={onSelectDay}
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
            {curveChoices.map((ind) => (
              <option key={ind.id} value={ind.id}>
                {ind.shortName}
              </option>
            ))}
          </select>
        }
      />

      <div className="card" style={{ gap: 8 }}>
        <div className="section-header">
          <strong style={{ fontSize: 12.6 }}>{metrics.phaseTitle}</strong>
          <span className={`badge ${compareMode === 'prolo' ? 'emerald' : 'red'}`}>
            {compareMode === 'prolo' ? '结构加固' : '激素反弹性变薄'}
          </span>
        </div>

        <div
          className="muted-copy"
          style={{ fontSize: 11.6, color: compareMode === 'steroid' ? 'var(--red)' : undefined }}
        >
          {compareMode === 'steroid'
            ? '激素注射虽可短期压制疼痛，但会抑制成纤维细胞合成胶原，远期韧带止点更易脆弱松弛。'
            : metrics.phaseSubtitle}
        </div>

        <div className="metrics-row">
          <div className="metric-box">
            <div className="metric-label">成纤维活跃</div>
            <div className="metric-val" style={{ color: '#2dd4bf' }}>
              {metrics.fibroblastActivity.toFixed(0)} / 100
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">胶原致密度</div>
            <div className="metric-val" style={{ color: 'var(--emerald)' }}>
              {metrics.tightness.toFixed(0)} / 100
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">关节稳定度</div>
            <div className="metric-val" style={{ color: 'var(--accent)' }}>
              {metrics.stability.toFixed(0)} / 100
            </div>
          </div>
        </div>
      </div>

      <div className="pillar-grid-2">
        {PROLO_MECHANISM_PILLARS.map((pillar) => {
          const isOn = layers[pillar.id];
          return (
            <button
              key={pillar.id}
              type="button"
              className={`pillar-mini ${isOn && compareMode === 'prolo' ? 'active' : ''}`}
              onClick={() => onToggleLayer(pillar.id)}
              disabled={compareMode === 'steroid'}
            >
              <div className="pillar-mini-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span className="factor-dot" style={{ background: pillar.accentColor }} />
                  <strong style={{ fontSize: 11.8 }}>{pillar.title}</strong>
                </span>
                <span className="pillar-mini-state">
                  {compareMode === 'steroid' ? '对比' : isOn ? '显示' : '隐藏'}
                </span>
              </div>
              <div className="pillar-mini-tags">
                {pillar.factors.map((f) => f.name).join(' · ')}
              </div>
            </button>
          );
        })}
      </div>
    </>
  );
};
