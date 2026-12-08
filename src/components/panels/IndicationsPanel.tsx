import React from 'react';
import { Activity, Columns2, Syringe } from 'lucide-react';
import { INDICATIONS, type IndicationId } from '../../data/prpData';

import type { IndicationViewMode } from '../../three/PrpSceneEngine';

interface IndicationsPanelProps {
  indicationId: IndicationId;
  onSelectIndication: (id: IndicationId) => void;
  repairProgress: number;
  onChangeRepair: (v: number) => void;
  showNeedleGuide: boolean;
  onToggleNeedleGuide: () => void;
  viewMode: IndicationViewMode;
  onChangeViewMode: (m: IndicationViewMode) => void;
}

export const IndicationsPanel: React.FC<IndicationsPanelProps> = ({
  indicationId,
  onSelectIndication,
  repairProgress,
  onChangeRepair,
  showNeedleGuide,
  onToggleNeedleGuide,
  viewMode,
  onChangeViewMode,
}) => {
  const info = INDICATIONS.find((i) => i.id === indicationId) || INDICATIONS[0];

  const statusLabel =
    repairProgress < 0.2
      ? '损伤初始态'
      : repairProgress < 0.58
      ? '靶向注入中'
      : repairProgress < 0.85
      ? '重塑演化中'
      : '远期转归态';

  return (
    <>
      <div className="card card-highlight">
        <div className="section-header">
          <div className="section-title">
            <Activity size={15} style={{ color: 'var(--gold)' }} />
            <span>运动医学常见部位（9类）</span>
          </div>
          <span className="badge gold">{info.categoryTag}</span>
        </div>

        <div className="indication-grid">
          {INDICATIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`ind-btn ${item.id === indicationId ? 'active' : ''}`}
              onClick={() => onSelectIndication(item.id)}
            >
              <span className="ind-btn-title">{item.shortName}</span>
              <span className="ind-btn-tag">{item.categoryTag}</span>
            </button>
          ))}
        </div>

        <div className="slider-row" style={{ marginTop: 4 }}>
          <div className="slider-header">
            <span>组织演化进度</span>
            <span style={{ color: 'var(--gold)' }}>{statusLabel}</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={repairProgress}
            onChange={(e) => onChangeRepair(parseFloat(e.target.value))}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button
            type="button"
            className={`btn-pill ${viewMode === 'split' ? 'active' : ''}`}
            style={{ fontSize: 11.4, padding: '5px 9px' }}
            onClick={() => onChangeViewMode(viewMode === 'split' ? 'treated' : 'split')}
          >
            <Columns2 size={13} />
            {viewMode === 'split'
              ? '双屏对比（双击任意侧放大）'
              : viewMode === 'treated'
              ? '全屏：PRP 干预（点此恢复双屏）'
              : '全屏：未干预（点此恢复双屏）'}
          </button>

          <button
            type="button"
            className={`btn-pill ${showNeedleGuide ? 'accent-active' : ''}`}
            style={{ fontSize: 11.4, padding: '5px 9px' }}
            onClick={onToggleNeedleGuide}
          >
            <Syringe size={13} />
            {showNeedleGuide ? '进针路径' : '隐藏路径'}
          </button>
        </div>
      </div>

      <div className="card">
        <div className="section-header">
          <strong style={{ fontSize: 13.5 }}>{info.name}</strong>
          <span className="badge emerald">
            {info.recommendedPrp === 'lp' ? 'LP-PRP' : 'LR / LP'}
          </span>
        </div>
        <div className="muted-copy" style={{ fontSize: 11.6 }}>
          {info.subtitle}
        </div>
        <div className="body-copy" style={{ fontSize: 12.2 }}>
          {info.summary}
        </div>

        <div
          style={{
            borderRadius: 8,
            border: '1px solid rgba(239, 68, 68, 0.35)',
            background: 'var(--red-soft)',
            padding: '7px 10px',
            fontSize: 11.8,
          }}
        >
          {info.untreatedOutcome}
        </div>

        <div className="metrics-row">
          <div className="metric-box">
            <div className="metric-label">起效窗口</div>
            <div className="metric-val" style={{ fontSize: 11.2 }}>
              {info.onsetWindow}
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">重塑高峰</div>
            <div className="metric-val" style={{ fontSize: 11.2 }}>
              {info.peakWindow}
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">有效参考</div>
            <div className="metric-val" style={{ fontSize: 11.2 }}>
              {info.responseRange.replace('临床改善率约 ', '').replace('改善率约 ', '').replace('保守', '')}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.8 }}>
          <div>
            <strong>常规疗程：</strong>
            <span style={{ color: 'var(--text-muted)' }}>{info.coursePlan}</span>
          </div>
          <div>
            <strong>引导方式：</strong>
            <span style={{ color: 'var(--text-muted)' }}>{info.guidanceNote}</span>
          </div>
          <div>
            <strong>康复配合：</strong>
            <span style={{ color: 'var(--text-muted)' }}>{info.rehabHighlight}</span>
          </div>
        </div>
      </div>
    </>
  );
};
