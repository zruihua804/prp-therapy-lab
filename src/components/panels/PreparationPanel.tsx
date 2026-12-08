import React from 'react';
import { Beaker, Layers } from 'lucide-react';
import {
  CENTRIFUGAL_LAYERS,
  PREP_STAGES,
  PRP_FORMULATIONS,
  type PrpFormulation,
} from '../../data/prpData';

interface PreparationPanelProps {
  prepProgress: number;
  onChangeProgress: (p: number) => void;
  formulation: PrpFormulation;
  onChangeFormulation: (f: PrpFormulation) => void;
}

export const PreparationPanel: React.FC<PreparationPanelProps> = ({
  prepProgress,
  onChangeProgress,
  formulation,
  onChangeFormulation,
}) => {
  const activeStage =
    PREP_STAGES.find((s) => prepProgress >= s.tStart && prepProgress <= s.tEnd) || PREP_STAGES[PREP_STAGES.length - 1];
  const formInfo = PRP_FORMULATIONS[formulation];

  return (
    <>
      <div className="card card-highlight">
        <div className="section-header">
          <div className="section-title">
            <Beaker size={15} style={{ color: 'var(--gold)' }} />
            <span>四步制备与靶向注射</span>
          </div>
          <span className="badge gold">{activeStage.durationBadge}</span>
        </div>

        <div className="stage-grid">
          {PREP_STAGES.map((st) => {
            const isActive = st.id === activeStage.id;
            return (
              <button
                key={st.id}
                type="button"
                className={`stage-btn ${isActive ? 'active' : ''}`}
                onClick={() => onChangeProgress(st.tFocus)}
              >
                <span className="stage-num">第 {st.stepNumber} 步</span>
                <span className="stage-name">{st.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="slider-row">
          <div className="slider-header">
            <span>流程进度</span>
            <span style={{ color: 'var(--gold)' }}>
              {activeStage.shortLabel} · {Math.round(prepProgress * 100)}%
            </span>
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
        <strong style={{ fontSize: 13.5 }}>{activeStage.title}</strong>
        <div className="body-copy">{activeStage.summary}</div>

        <div className="metrics-row">
          {activeStage.keyMetrics.map((m) => (
            <div key={m.label} className="metric-box">
              <div className="metric-label">{m.label}</div>
              <div className="metric-val">{m.value}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="section-title" style={{ fontSize: 13 }}>
          <Layers size={14} style={{ color: 'var(--accent)' }} />
          <span>密度离心三层结构</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {CENTRIFUGAL_LAYERS.map((layer) => (
            <div key={layer.id} className="layer-bar">
              <div className="layer-swatch" style={{ background: layer.color }} />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.8, fontWeight: 700 }}>
                  <span>{layer.name}</span>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>{layer.density}</span>
                </div>
                <div className="muted-copy" style={{ fontSize: 11.4, marginTop: 1 }}>
                  {layer.note}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <strong style={{ fontSize: 13 }}>制剂分型</strong>
        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${formulation === 'lp' ? 'active' : ''}`}
            onClick={() => onChangeFormulation('lp')}
          >
            LP-PRP 贫白细胞
          </button>
          <button
            type="button"
            className={`seg-btn ${formulation === 'lr' ? 'active' : ''}`}
            onClick={() => onChangeFormulation('lr')}
          >
            LR-PRP 富白细胞
          </button>
        </div>
        <div className="muted-copy" style={{ color: 'var(--gold)', fontWeight: 600 }}>
          {formInfo.title}
        </div>
        <div className="body-copy" style={{ fontSize: 12.2 }}>
          {formInfo.summary}
        </div>
      </div>
    </>
  );
};
