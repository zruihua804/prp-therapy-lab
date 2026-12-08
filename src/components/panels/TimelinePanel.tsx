import React, { useState } from 'react';
import { Clock } from 'lucide-react';
import { INDICATIONS, type IndicationId } from '../../data/prpData';
import {
  TIMELINE_LANDMARKS,
  dayToProgress,
  evaluateEfficacyAtDay,
  formatDayLabel,
  progressToDay,
} from '../../model/efficacyModel';
import { EfficacyChart } from '../EfficacyChart';

interface TimelinePanelProps {
  indicationId: IndicationId;
  onSelectIndication: (id: IndicationId) => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
}

export const TimelinePanel: React.FC<TimelinePanelProps> = ({
  indicationId,
  onSelectIndication,
  selectedDay,
  onSelectDay,
}) => {
  const [showBioSubcurves, setShowBioSubcurves] = useState(false);

  const snap = evaluateEfficacyAtDay(selectedDay, indicationId);
  const progress = dayToProgress(selectedDay);
  const activeInd = INDICATIONS.find((i) => i.id === indicationId) || INDICATIONS[0];

  return (
    <>
      <div className="card card-highlight">
        <div className="section-header">
          <div className="section-title">
            <Clock size={15} style={{ color: 'var(--gold)' }} />
            <span>起效时间与疗效对比</span>
          </div>
          <span className="badge gold">{formatDayLabel(selectedDay)}</span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {INDICATIONS.map((ind) => (
            <button
              key={ind.id}
              type="button"
              className={`hud-btn ${ind.id === indicationId ? 'active' : ''}`}
              style={{ border: '1px solid var(--border)', padding: '3px 8px', fontSize: 11.2 }}
              onClick={() => onSelectIndication(ind.id)}
            >
              {ind.shortName}
            </button>
          ))}
        </div>

        <div className="slider-row">
          <div className="slider-header">
            <span>时间轴进度（0–12个月）</span>
            <span style={{ color: 'var(--accent)' }}>{activeInd.shortName}</span>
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
              style={{ border: '1px solid var(--border)', padding: '3px 6px', fontSize: 10.8 }}
              onClick={() => onSelectDay(lm.day)}
            >
              {lm.shortLabel}
            </button>
          ))}
        </div>
      </div>

      <EfficacyChart
        indicationId={indicationId}
        selectedDay={selectedDay}
        onSelectDay={onSelectDay}
        showBioSubcurves={showBioSubcurves}
        onToggleBioSubcurves={() => setShowBioSubcurves((v) => !v)}
      />

      <div className="card">
        <strong style={{ fontSize: 13 }}>{snap.phaseTitle}</strong>
        <div className="body-copy" style={{ fontSize: 12.2 }}>
          {snap.phaseSubtitle}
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
    </>
  );
};
