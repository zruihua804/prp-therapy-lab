import React from 'react';
import { Beaker, ShieldCheck } from 'lucide-react';
import {
  PROLO_CONCENTRATIONS,
  PROLO_PREP_STAGES,
  type ProloConcentration,
} from '../../data/proloData';

interface ProloPrepPanelProps {
  prepProgress: number;
  onChangeProgress: (p: number) => void;
  concentration: ProloConcentration;
  onChangeConcentration: (c: ProloConcentration) => void;
}

const CONCENTRATION_ORDER: ProloConcentration[] = ['12.5', '15', '25'];

export const ProloPrepPanel: React.FC<ProloPrepPanelProps> = ({
  prepProgress,
  onChangeProgress,
  concentration,
  onChangeConcentration,
}) => {
  const activeStage =
    PROLO_PREP_STAGES.find((s) => prepProgress >= s.tStart && prepProgress <= s.tEnd) ||
    PROLO_PREP_STAGES[PROLO_PREP_STAGES.length - 1];
  const spec = PROLO_CONCENTRATIONS[concentration];
  const dexPct = Math.round((spec.dextrose50Ml / 10) * 100);
  const dilPct = 100 - dexPct;

  return (
    <>
      <div className="card card-highlight">
        <div className="section-header">
          <div className="section-title">
            <Beaker size={15} style={{ color: '#2dd4bf' }} />
            <span>高渗葡萄糖 · 3步调配与止点注射</span>
          </div>
          <span className="badge" style={{ background: 'rgba(45, 212, 191, 0.16)', color: '#2dd4bf' }}>
            {activeStage.durationBadge}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          {PROLO_PREP_STAGES.map((st) => (
            <button
              key={st.id}
              type="button"
              className={`stage-btn ${activeStage.id === st.id ? 'active' : ''}`}
              onClick={() => onChangeProgress(st.tFocus)}
            >
              <span className="stage-num">0{st.stepNumber}</span>
              <span className="stage-name">{st.shortLabel}</span>
            </button>
          ))}
        </div>

        <div className="slider-row">
          <div className="slider-header">
            <span>流程演进</span>
            <span style={{ color: '#2dd4bf' }}>{Math.round(prepProgress * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={prepProgress}
            onChange={(e) => onChangeProgress(parseFloat(e.target.value))}
          />
        </div>
      </div>

      <div className="card">
        <div className="section-header">
          <strong style={{ fontSize: 13.5 }}>
            第 {activeStage.stepNumber} 步 · {activeStage.title}
          </strong>
          <span className="badge emerald">无激素 / 免抽血</span>
        </div>

        <div className="body-copy" style={{ fontSize: 12.4 }}>
          {activeStage.summary}
        </div>

        <div className="metrics-row">
          {activeStage.keyMetrics.map((m) => (
            <div key={m.label} className="metric-box">
              <div className="metric-label">{m.label}</div>
              <div className="metric-val" style={{ fontSize: 11.4, color: 'var(--accent)' }}>
                {m.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="section-header">
          <div className="section-title" style={{ fontSize: 13 }}>
            <ShieldCheck size={14} style={{ color: '#2dd4bf' }} />
            <span>诊室精准浓度配比（共 10 mL）</span>
          </div>
          <span className="badge" style={{ background: 'rgba(45, 212, 191, 0.16)', color: '#2dd4bf' }}>
            {spec.shortLabel}
          </span>
        </div>

        <div className="segmented">
          {CONCENTRATION_ORDER.map((cid) => (
            <button
              key={cid}
              type="button"
              className={`seg-btn ${concentration === cid ? 'active' : ''}`}
              onClick={() => onChangeConcentration(cid)}
            >
              {PROLO_CONCENTRATIONS[cid].shortLabel}
            </button>
          ))}
        </div>

        {/* Visual 10 mL syringe proportion bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 2 }}>
          <div
            style={{
              height: 12,
              borderRadius: 999,
              overflow: 'hidden',
              display: 'flex',
              border: '1px solid var(--border)',
              background: 'rgba(15, 23, 42, 0.35)',
            }}
          >
            <div
              style={{
                width: `${dexPct}%`,
                background: 'linear-gradient(90deg, #14b8a6, #2dd4bf)',
                transition: 'width 200ms ease',
              }}
              title={`50% 葡萄糖原液 ${spec.dextrose50Ml} mL`}
            />
            <div
              style={{
                width: `${dilPct}%`,
                background: 'linear-gradient(90deg, #38bdf8, #7dd3fc)',
                transition: 'width 200ms ease',
              }}
              title={`生理盐水 + 少量利多卡因 ${spec.salineLidoMl} mL`}
            />
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 11,
              color: 'var(--text-muted)',
            }}
          >
            <span style={{ color: '#2dd4bf' }}>
              50% 葡萄糖原液 {spec.dextrose50Ml.toFixed(1)} mL ({dexPct}%)
            </span>
            <span style={{ color: '#38bdf8' }}>
              生理盐水/利多卡因 {spec.salineLidoMl.toFixed(1)} mL ({dilPct}%)
            </span>
          </div>
        </div>

        <div className="muted-copy" style={{ fontSize: 11.8 }}>
          <strong style={{ color: 'var(--text-main)' }}>适用定位：</strong>
          {spec.targetUse} — {spec.summary}
        </div>
      </div>
    </>
  );
};
