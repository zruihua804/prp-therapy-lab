import React from 'react';
import { Droplets, ShieldCheck } from 'lucide-react';
import {
  HA_FORMULATIONS,
  HA_PROCEDURE_STAGES,
  type HaFormulation,
} from '../../data/haData';

interface HaProcedurePanelProps {
  prepProgress: number;
  onChangeProgress: (p: number) => void;
  formulation: HaFormulation;
  onChangeFormulation: (f: HaFormulation) => void;
}

export const HaProcedurePanel: React.FC<HaProcedurePanelProps> = ({
  prepProgress,
  onChangeProgress,
  formulation,
  onChangeFormulation,
}) => {
  const activeStage =
    HA_PROCEDURE_STAGES.find((s) => prepProgress >= s.tStart && prepProgress <= s.tEnd) ||
    HA_PROCEDURE_STAGES[HA_PROCEDURE_STAGES.length - 1];
  const formInfo = HA_FORMULATIONS[formulation];

  return (
    <>
      <div className="card card-highlight">
        <div className="section-header">
          <div className="section-title">
            <Droplets size={15} style={{ color: 'var(--violet)' }} />
            <span>玻璃酸钠 · 3步无菌定位注射</span>
          </div>
          <span className="badge" style={{ background: 'var(--violet-soft)', color: 'var(--violet)' }}>
            {activeStage.durationBadge}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          {HA_PROCEDURE_STAGES.map((st) => (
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
            <span style={{ color: 'var(--gold)' }}>{Math.round(prepProgress * 100)}%</span>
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
          <span className="badge emerald">免抽血</span>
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
            <ShieldCheck size={14} style={{ color: 'var(--violet)' }} />
            <span>剂型选择（3D 分子结构对比）</span>
          </div>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${formulation === 'linear' ? 'active' : ''}`}
            onClick={() => onChangeFormulation('linear')}
          >
            标准线性（多针/滑囊）
          </button>
          <button
            type="button"
            className={`seg-btn ${formulation === 'crosslinked' ? 'active' : ''}`}
            onClick={() => onChangeFormulation('crosslinked')}
          >
            交联长效（单针关节）
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <strong style={{ fontSize: 12.4, color: 'var(--violet)' }}>{formInfo.title}</strong>
          <div className="muted-copy" style={{ fontSize: 11.8 }}>
            {formInfo.summary}
          </div>
        </div>
      </div>
    </>
  );
};
