import React, { useState } from 'react';
import { Layers, Microscope } from 'lucide-react';
import { INDICATIONS, MECHANISM_PILLARS, type IndicationId, type MechanismLayerId } from '../../data/prpData';
import {
  TIMELINE_LANDMARKS,
  dayToProgress,
  evaluateEfficacyAtDay,
  formatDayLabel,
  progressToDay,
} from '../../model/efficacyModel';
import type { MechViewMode } from '../../three/PrpSceneEngine';
import { EfficacyChart } from '../EfficacyChart';

interface MechanismPanelProps {
  selectedDay: number;
  onSelectDay: (day: number) => void;
  curveIndicationId: IndicationId;
  onSelectCurveIndication: (id: IndicationId) => void;
  viewMode: MechViewMode;
  onChangeViewMode: (mode: MechViewMode) => void;
  layers: Record<MechanismLayerId, boolean>;
  onToggleLayer: (id: MechanismLayerId) => void;
  compareMode: 'prp' | 'steroid';
  onChangeCompareMode: (m: 'prp' | 'steroid') => void;
}

export const MechanismPanel: React.FC<MechanismPanelProps> = ({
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
}) => {
  const [showBioSubcurves, setShowBioSubcurves] = useState(false);

  const snap = evaluateEfficacyAtDay(selectedDay, curveIndicationId);
  const progress = dayToProgress(selectedDay);

  return (
    <>
      <div className="card card-highlight" style={{ gap: 8 }}>
        <div className="section-header">
          <div className="section-title">
            <Layers size={15} style={{ color: 'var(--gold)' }} />
            <span>冈上肌腱修复与疗效</span>
          </div>
          <span className="badge gold">{formatDayLabel(selectedDay)}</span>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${compareMode === 'prp' ? 'active' : ''}`}
            onClick={() => onChangeCompareMode('prp')}
          >
            PRP 生物修复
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
            肩袖宏观视角
          </button>
          <button
            type="button"
            className={`seg-btn ${viewMode === 'micro' ? 'active' : ''}`}
            onClick={() => onChangeViewMode('micro')}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
          >
            <Microscope size={13} />
            微观纤维放大
          </button>
        </div>

        <div className="slider-row" style={{ gap: 4 }}>
          <div className="slider-header">
            <span>恢复时间轴（0–12个月）</span>
            <span style={{ color: 'var(--accent)', fontSize: 11 }}>双击肩袖可切换微观放大</span>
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
        headerExtra={
          <select
            className="chart-ind-select"
            aria-label="疗效曲线适应部位"
            value={curveIndicationId}
            onChange={(e) => onSelectCurveIndication(e.target.value as IndicationId)}
          >
            {INDICATIONS.map((ind) => (
              <option key={ind.id} value={ind.id}>
                {ind.shortName}
              </option>
            ))}
          </select>
        }
      />

      <div className="card" style={{ gap: 8 }}>
        <div className="section-header">
          <strong style={{ fontSize: 12.6 }}>{snap.phaseTitle}</strong>
          <span className={`badge ${compareMode === 'prp' ? 'emerald' : 'red'}`}>
            {compareMode === 'prp' ? '结构再生' : '短期抗炎'}
          </span>
        </div>

        <div className="muted-copy" style={{ fontSize: 11.6, color: compareMode === 'steroid' ? 'var(--red)' : undefined }}>
          {compareMode === 'steroid'
            ? '糖皮质激素短期强效镇痛，但不促进胶原桥接，4–8 周后疗效回落。'
            : snap.phaseSubtitle}
        </div>

        <div className="metrics-row">
          <div className="metric-box">
            <div className="metric-label">生长因子</div>
            <div className="metric-val" style={{ color: 'var(--accent)' }}>
              {snap.growthFactors.toFixed(0)} / 100
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">慢性炎症</div>
            <div className="metric-val" style={{ color: snap.inflammation > 50 ? 'var(--red)' : 'var(--emerald)' }}>
              {snap.inflammation.toFixed(0)} / 100
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">组织强度</div>
            <div className="metric-val" style={{ color: 'var(--gold)' }}>
              {snap.tissueStrength.toFixed(0)} / 100
            </div>
          </div>
        </div>
      </div>

      <div className="pillar-grid-2">
        {MECHANISM_PILLARS.map((pillar) => {
          const isOn = layers[pillar.id];
          return (
            <button
              key={pillar.id}
              type="button"
              className={`pillar-mini ${isOn && compareMode === 'prp' ? 'active' : ''}`}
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
