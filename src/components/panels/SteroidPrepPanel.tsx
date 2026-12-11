import React from 'react';
import { Beaker, ShieldCheck } from 'lucide-react';
import { STEROID_FORMULA_SPEC, STEROID_PREP_STAGES } from '../../data/steroidData';

interface SteroidPrepPanelProps {
  prepProgress: number;
  onChangeProgress: (p: number) => void;
}

export const SteroidPrepPanel: React.FC<SteroidPrepPanelProps> = ({
  prepProgress,
  onChangeProgress,
}) => {
  const activeStage =
    STEROID_PREP_STAGES.find((s) => prepProgress >= s.tStart && prepProgress <= s.tEnd) ||
    STEROID_PREP_STAGES[STEROID_PREP_STAGES.length - 1];

  return (
    <>
      <div className="card card-highlight">
        <div className="section-header">
          <div className="section-title">
            <Beaker size={15} style={{ color: '#fb7185' }} />
            <span>类固醇 · 3步经典配比与超声注射</span>
          </div>
          <span className="badge" style={{ background: 'rgba(251, 113, 133, 0.16)', color: '#fb7185' }}>
            {activeStage.durationBadge}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          {STEROID_PREP_STAGES.map((st) => (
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
            <span style={{ color: '#fb7185' }}>{Math.round(prepProgress * 100)}%</span>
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
          <span className="badge gold">避开肌腱实质</span>
        </div>

        <div className="body-copy" style={{ fontSize: 12.4 }}>
          {activeStage.summary}
        </div>

        <div className="metrics-row">
          {activeStage.keyMetrics.map((m) => (
            <div key={m.label} className="metric-box">
              <div className="metric-label">{m.label}</div>
              <div className="metric-val" style={{ fontSize: 11.1, color: 'var(--accent)' }}>
                {m.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="section-header">
          <div className="section-title" style={{ fontSize: 13 }}>
            <ShieldCheck size={14} style={{ color: '#fbbf24' }} />
            <span>复方倍他米松临床经典配比（共 {STEROID_FORMULA_SPEC.totalMl} mL）</span>
          </div>
        </div>

        {/* 1 mL Betamethasone (20%) + 2 mL Lidocaine (40%) + 2 mL NaCl (40%) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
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
              style={{ width: '20%', background: 'linear-gradient(90deg, #fb7185, #fbbf24)' }}
              title="1 支复方倍他米松 (1 mL / 20%)"
            />
            <div
              style={{ width: '40%', background: 'linear-gradient(90deg, #0284c7, #38bdf8)' }}
              title="利多卡因 2 mL (40%)"
            />
            <div
              style={{ width: '40%', background: 'linear-gradient(90deg, #cbd5e1, #e2e8f0)' }}
              title="0.9% 氯化钠 2 mL (40%)"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.8, gap: 4 }}>
            <span style={{ color: '#fb7185' }}>倍他米松 1 支(1 mL)</span>
            <span style={{ color: '#38bdf8' }}>利多卡因 2 mL</span>
            <span style={{ color: 'var(--text-muted)' }}>0.9% 氯化钠 2 mL</span>
          </div>
        </div>

        <div
          style={{
            borderRadius: 8,
            border: '1px solid rgba(251, 191, 36, 0.38)',
            background: 'rgba(251, 191, 36, 0.1)',
            padding: '7px 9px',
            fontSize: 11.4,
            lineHeight: 1.5,
          }}
        >
          <div>
            <strong style={{ color: '#fbbf24' }}>起效时间：</strong>
            {STEROID_FORMULA_SPEC.onsetSummary}
          </div>
          <div style={{ marginTop: 3 }}>
            <strong style={{ color: '#fb7185' }}>结晶反应提示：</strong>
            {STEROID_FORMULA_SPEC.flareNote}
          </div>
        </div>
      </div>
    </>
  );
};
