import React from 'react';
import { Activity, Columns2, Syringe } from 'lucide-react';
import { HA_INDICATIONS, type HaIndicationId } from '../../data/haData';
import type { IndicationViewMode } from '../../three/PrpSceneEngine';

interface HaIndicationsPanelProps {
  indicationId: HaIndicationId;
  onSelectIndication: (id: HaIndicationId) => void;
  repairProgress: number;
  onChangeRepair: (v: number) => void;
  showNeedleGuide: boolean;
  onToggleNeedleGuide: () => void;
  viewMode: IndicationViewMode;
  onChangeViewMode: (m: IndicationViewMode) => void;
}

export const HaIndicationsPanel: React.FC<HaIndicationsPanelProps> = ({
  indicationId,
  onSelectIndication,
  repairProgress,
  onChangeRepair,
  showNeedleGuide,
  onToggleNeedleGuide,
  viewMode,
  onChangeViewMode,
}) => {
  const info = HA_INDICATIONS.find((i) => i.id === indicationId) || HA_INDICATIONS[0];

  const statusLabel =
    repairProgress < 0.22
      ? '干磨 / 刺激态'
      : repairProgress < 0.56
      ? '超声精准注药'
      : repairProgress < 0.85
      ? '液压隔离铺展'
      : '顺滑维持态';

  return (
    <>
      <div className="card card-highlight">
        <div className="section-header">
          <div className="section-title">
            <Activity size={15} style={{ color: 'var(--violet)' }} />
            <span>玻璃酸钠临床部位（6类）</span>
          </div>
          <span className="badge" style={{ background: 'var(--violet-soft)', color: 'var(--violet)' }}>
            {info.categoryTag}
          </span>
        </div>

        <div className="indication-grid">
          {HA_INDICATIONS.map((item) => (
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
            <span>注药与隔离演进</span>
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
              ? '全屏：玻璃酸钠干预（点此恢复双屏）'
              : '全屏：未干预对照（点此恢复双屏）'}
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
            {info.recommendedHa === 'crosslinked' ? '交联单针' : '线性/滑囊'}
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
          未干预：{info.untreatedOutcome}
        </div>

        <div className="metrics-row">
          <div className="metric-box">
            <div className="metric-label">起效窗口</div>
            <div className="metric-val" style={{ fontSize: 11.2 }}>
              {info.onsetWindow}
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">舒适维持</div>
            <div className="metric-val" style={{ fontSize: 11.2 }}>
              {info.durationWindow}
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">常用剂型</div>
            <div className="metric-val" style={{ fontSize: 11.2, color: 'var(--violet)' }}>
              {info.recommendedHa === 'crosslinked' ? '交联长效' : '标准线性'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.8 }}>
          <div>
            <strong>常规疗程：</strong>
            <span style={{ color: 'var(--text-muted)' }}>{info.coursePlan}</span>
          </div>
          <div>
            <strong>超声定位：</strong>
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
