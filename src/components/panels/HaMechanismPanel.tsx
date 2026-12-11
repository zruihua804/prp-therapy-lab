import React, { useState } from 'react';
import { Layers, Microscope } from 'lucide-react';
import {
  HA_INDICATIONS,
  HA_MECHANISM_PILLARS,
  evaluateHaMetricsAtDay,
  type HaIndicationId,
  type HaLayerId,
} from '../../data/haData';
import { INDICATIONS, type IndicationId } from '../../data/prpData';
import {
  TIMELINE_LANDMARKS,
  dayToProgress,
  formatDayLabel,
  progressToDay,
} from '../../model/efficacyModel';
import type { MechViewMode } from '../../three/PrpSceneEngine';
import { EfficacyChart } from '../EfficacyChart';

interface HaMechanismPanelProps {
  selectedDay: number;
  onSelectDay: (day: number) => void;
  curveIndicationId: IndicationId;
  onSelectCurveIndication: (id: IndicationId) => void;
  viewMode: MechViewMode;
  onChangeViewMode: (mode: MechViewMode) => void;
  layers: Record<HaLayerId, boolean>;
  onToggleLayer: (id: HaLayerId) => void;
  compareMode: 'ha' | 'untreated';
  onChangeCompareMode: (m: 'ha' | 'untreated') => void;
}

export const HaMechanismPanel: React.FC<HaMechanismPanelProps> = ({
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

  const metrics = evaluateHaMetricsAtDay(selectedDay);
  const progress = dayToProgress(selectedDay);
  const haCurveChoices = INDICATIONS.filter((ind) =>
    ['cartilage', 'tendon', 'ligament', 'meniscus'].includes(ind.id)
  );
  void (undefined as HaIndicationId | undefined);
  void HA_INDICATIONS;

  return (
    <>
      <div className="card card-highlight" style={{ gap: 8 }}>
        <div className="section-header">
          <div className="section-title">
            <Layers size={15} style={{ color: 'var(--violet)' }} />
            <span>玻璃酸钠 · 润滑防粘连与疗效</span>
          </div>
          <span className="badge gold">{formatDayLabel(selectedDay)}</span>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${compareMode === 'ha' ? 'active' : ''}`}
            onClick={() => onChangeCompareMode('ha')}
          >
            玻璃酸钠保护
          </button>
          <button
            type="button"
            className={`seg-btn ${compareMode === 'untreated' ? 'active' : ''}`}
            onClick={() => onChangeCompareMode('untreated')}
          >
            对比：滑液干磨/粘连
          </button>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${viewMode === 'macro' ? 'active' : ''}`}
            onClick={() => onChangeViewMode('macro')}
          >
            关节宏观缓冲
          </button>
          <button
            type="button"
            className={`seg-btn ${viewMode === 'micro' ? 'active' : ''}`}
            onClick={() => onChangeViewMode('micro')}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
          >
            <Microscope size={13} />
            微观分子滑动
          </button>
        </div>

        <div className="slider-row" style={{ gap: 4 }}>
          <div className="slider-header">
            <span>疗效时间轴（0–12个月）</span>
            <span style={{ color: 'var(--accent)', fontSize: 11 }}>双击关节间隙可切换微观</span>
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
            aria-label="玻璃酸钠疗效对比部位"
            value={curveIndicationId}
            onChange={(e) => onSelectCurveIndication(e.target.value as IndicationId)}
          >
            {haCurveChoices.map((ind) => (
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
          <span className={`badge ${compareMode === 'ha' ? 'emerald' : 'red'}`}>
            {compareMode === 'ha' ? '黏弹性隔离' : '摩擦粘连'}
          </span>
        </div>

        <div className="muted-copy" style={{ fontSize: 11.6, color: compareMode === 'untreated' ? 'var(--red)' : undefined }}>
          {compareMode === 'untreated'
            ? '缺乏足够润滑隔垫时，负重挤压加速软骨干磨，滑囊或腱周亦易长出白色纤维粘连带。'
            : metrics.phaseSubtitle}
        </div>

        <div className="metrics-row">
          <div className="metric-box">
            <div className="metric-label">关节润滑度</div>
            <div className="metric-val" style={{ color: 'var(--violet)' }}>
              {metrics.lubrication.toFixed(0)} / 100
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">刺激反应</div>
            <div className="metric-val" style={{ color: metrics.irritation > 50 ? 'var(--red)' : 'var(--emerald)' }}>
              {metrics.irritation.toFixed(0)} / 100
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">缓冲维持力</div>
            <div className="metric-val" style={{ color: 'var(--accent)' }}>
              {metrics.cushionSupport.toFixed(0)} / 100
            </div>
          </div>
        </div>
      </div>

      <div className="pillar-grid-2">
        {HA_MECHANISM_PILLARS.map((pillar) => {
          const isOn = layers[pillar.id];
          return (
            <button
              key={pillar.id}
              type="button"
              className={`pillar-mini ${isOn && compareMode === 'ha' ? 'active' : ''}`}
              onClick={() => onToggleLayer(pillar.id)}
              disabled={compareMode === 'untreated'}
            >
              <div className="pillar-mini-head">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span className="factor-dot" style={{ background: pillar.accentColor }} />
                  <strong style={{ fontSize: 11.8 }}>{pillar.title}</strong>
                </span>
                <span className="pillar-mini-state">
                  {compareMode === 'untreated' ? '对比' : isOn ? '显示' : '隐藏'}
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
