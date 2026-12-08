import React from 'react';
import { Layers } from 'lucide-react';
import { MECHANISM_PILLARS, type MechanismLayerId } from '../../data/prpData';

interface MechanismPanelProps {
  mechProgress: number;
  onChangeProgress: (p: number) => void;
  layers: Record<MechanismLayerId, boolean>;
  onToggleLayer: (id: MechanismLayerId) => void;
  compareMode: 'prp' | 'steroid';
  onChangeCompareMode: (m: 'prp' | 'steroid') => void;
}

export const MechanismPanel: React.FC<MechanismPanelProps> = ({
  mechProgress,
  onChangeProgress,
  layers,
  onToggleLayer,
  compareMode,
  onChangeCompareMode,
}) => {
  return (
    <>
      <div className="card card-highlight">
        <div className="section-header">
          <div className="section-title">
            <Layers size={15} style={{ color: 'var(--gold)' }} />
            <span>肩袖冈上肌腱 · 部分损伤修复机制</span>
          </div>
          <span className={`badge ${compareMode === 'prp' ? 'emerald' : 'red'}`}>
            {compareMode === 'prp' ? '生物修复' : '激素对比'}
          </span>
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

        <div className="slider-row">
          <div className="slider-header">
            <span>修复演进进度</span>
            <span style={{ color: 'var(--gold)' }}>{Math.round(mechProgress * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={mechProgress}
            onChange={(e) => onChangeProgress(parseFloat(e.target.value))}
          />
        </div>

        {compareMode === 'steroid' && (
          <div className="muted-copy" style={{ color: 'var(--red)', fontSize: 12 }}>
            糖皮质激素短期内强效抑制局部炎症反应，但不参与胶原重建或血管新生，药效减退后疼痛易复发。
          </div>
        )}
      </div>

      <div className="pillar-list">
        {MECHANISM_PILLARS.map((pillar) => {
          const isOn = layers[pillar.id];
          return (
            <div key={pillar.id} className={`pillar-card ${isOn ? 'active' : ''}`}>
              <div className="pillar-top">
                <div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: pillar.accentColor, marginRight: 6 }}>
                    {pillar.badge}
                  </span>
                  <strong style={{ fontSize: 13 }}>{pillar.title}</strong>
                </div>
                <button
                  type="button"
                  className={`btn-pill ${isOn ? 'active' : ''}`}
                  style={{ padding: '3px 9px', fontSize: 11 }}
                  onClick={() => onToggleLayer(pillar.id)}
                  disabled={compareMode === 'steroid'}
                >
                  {isOn ? '显示中' : '已隐藏'}
                </button>
              </div>

              <div className="muted-copy" style={{ fontSize: 12 }}>
                {pillar.summary}
              </div>

              <div className="factor-chips">
                {pillar.factors.map((f) => (
                  <div key={f.name} className="factor-row">
                    <span className="factor-dot" style={{ background: f.color }} />
                    <span>
                      <strong>{f.name}：</strong>
                      <span style={{ color: 'var(--text-muted)' }}>{f.role}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};
