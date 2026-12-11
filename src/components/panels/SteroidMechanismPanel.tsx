import React, { useState } from 'react';
import { Layers, Microscope } from 'lucide-react';
import {
  STEROID_MECHANISM_PILLARS,
  evaluateSteroidMetricsAtDay,
  type SteroidLayerId,
} from '../../data/steroidData';
import { INDICATIONS, type IndicationId } from '../../data/prpData';
import {
  TIMELINE_LANDMARKS,
  dayToProgress,
  formatDayLabel,
  progressToDay,
} from '../../model/efficacyModel';
import type { MechViewMode } from '../../three/PrpSceneEngine';
import { EfficacyChart } from '../EfficacyChart';

interface SteroidMechanismPanelProps {
  selectedDay: number;
  onSelectDay: (day: number) => void;
  curveIndicationId: IndicationId;
  onSelectCurveIndication: (id: IndicationId) => void;
  viewMode: MechViewMode;
  onChangeViewMode: (mode: MechViewMode) => void;
  layers: Record<SteroidLayerId, boolean>;
  onToggleLayer: (id: SteroidLayerId) => void;
  compareMode: 'steroid' | 'untreated';
  onChangeCompareMode: (m: 'steroid' | 'untreated') => void;
}

const STEROID_CURVE_INDICATIONS: IndicationId[] = [
  'tendon',
  'ligament',
  'cartilage',
  'plantar_fascia',
  'facet',
];

export const SteroidMechanismPanel: React.FC<SteroidMechanismPanelProps> = ({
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

  const metrics = evaluateSteroidMetricsAtDay(selectedDay);
  const progress = dayToProgress(selectedDay);
  const curveChoices = INDICATIONS.filter((ind) => STEROID_CURVE_INDICATIONS.includes(ind.id));
  const landmarksWithDay1 = [
    TIMELINE_LANDMARKS[0],
    { day: 1, label: '第 1 天', shortLabel: 'D1' },
    ...TIMELINE_LANDMARKS.slice(1),
  ];

  return (
    <>
      <div className="card card-highlight" style={{ gap: 8 }}>
        <div className="section-header">
          <div className="section-title">
            <Layers size={15} style={{ color: '#fb7185' }} />
            <span>胫后肌腱消炎与无痛康复窗口</span>
          </div>
          <span className="badge gold">{formatDayLabel(selectedDay)}</span>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${compareMode === 'steroid' ? 'active' : ''}`}
            onClick={() => onChangeCompareMode('steroid')}
          >
            倍他米松消炎吸收
          </button>
          <button
            type="button"
            className={`seg-btn ${compareMode === 'untreated' ? 'active' : ''}`}
            onClick={() => onChangeCompareMode('untreated')}
          >
            对比：持续红肿渗出
          </button>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${viewMode === 'macro' ? 'active' : ''}`}
            onClick={() => onChangeViewMode('macro')}
          >
            足踝宏观
          </button>
          <button
            type="button"
            className={`seg-btn ${viewMode === 'micro' ? 'active' : ''}`}
            onClick={() => onChangeViewMode('micro')}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
          >
            <Microscope size={13} />
            微观腱鞘放大
          </button>
        </div>

        <div className="slider-row" style={{ gap: 4 }}>
          <div className="slider-header">
            <span>消炎与康复窗口（0–12个月）</span>
            <span style={{ color: '#fb7185', fontSize: 11 }}>双击胫后肌腱鞘可放大</span>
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
          {landmarksWithDay1.map((lm) => (
            <button
              key={lm.day}
              type="button"
              className={`hud-btn ${Math.abs(lm.day - selectedDay) <= (lm.day <= 3 ? 0.6 : 2) ? 'active' : ''}`}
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
        defaultShowSteroid
        headerExtra={
          <select
            className="chart-ind-select"
            aria-label="类固醇疗效对比部位"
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
          <span
            className={`badge ${
              compareMode === 'untreated' ? 'red' : metrics.rehabWindowActive ? 'emerald' : 'gold'
            }`}
          >
            {compareMode === 'untreated'
              ? '炎性持续积液'
              : metrics.rehabWindowActive
              ? '无痛康复窗口期'
              : selectedDay <= 2
              ? '起效 / 短暂结晶窗'
              : '药效代谢期'}
          </span>
        </div>

        <div
          className="muted-copy"
          style={{ fontSize: 11.6, color: compareMode === 'untreated' ? 'var(--red)' : undefined }}
        >
          {compareMode === 'untreated'
            ? '急慢性显著滑膜炎症持续积液肿胀，疼痛反复抑制小腿与足底肌群发力，使患者难以推进正常康复训练。'
            : metrics.phaseSubtitle}
        </div>

        {compareMode === 'steroid' && selectedDay <= 2 && (
          <div
            style={{
              borderRadius: 8,
              border: '1px solid rgba(251, 191, 36, 0.4)',
              background: 'rgba(251, 191, 36, 0.1)',
              padding: '6px 9px',
              fontSize: 11.3,
              color: '#fde047',
            }}
          >
            <strong>短暂结晶反应提示（0–48h）：</strong>
            微结晶缓释初期偶可感局部微酸胀（{metrics.crystalFlareRisk}% 反应度），冰敷休息 1–2 天即退，24–48h 速效消炎随之全面展开。
          </div>
        )}

        <div className="metrics-row">
          <div className="metric-box">
            <div className="metric-label">炎症活跃度</div>
            <div
              className="metric-val"
              style={{ color: metrics.inflammationLevel > 50 ? '#fb7185' : '#34d399' }}
            >
              {metrics.inflammationLevel} / 100
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">疼痛缓解度</div>
            <div className="metric-val" style={{ color: '#fbbf24' }}>
              {metrics.painRelief} / 100
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">康复窗口期</div>
            <div
              className="metric-val"
              style={{
                fontSize: 11.2,
                color: metrics.rehabWindowActive ? '#34d399' : 'var(--text-muted)',
              }}
            >
              {metrics.rehabWindowActive ? '黄金开启' : selectedDay <= 2 ? '即将开启' : '巩固维持'}
            </div>
          </div>
        </div>
      </div>

      <div className="pillar-grid-2">
        {STEROID_MECHANISM_PILLARS.map((pillar) => {
          const isOn = layers[pillar.id];
          return (
            <button
              key={pillar.id}
              type="button"
              className={`pillar-mini ${isOn && compareMode === 'steroid' ? 'active' : ''}`}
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
