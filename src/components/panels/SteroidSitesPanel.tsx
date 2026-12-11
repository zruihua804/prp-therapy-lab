import React from 'react';
import { Activity, Columns2, Syringe } from 'lucide-react';
import { STEROID_SITES, type SteroidSiteId } from '../../data/steroidData';
import type { IndicationViewMode } from '../../three/PrpSceneEngine';

interface SteroidSitesPanelProps {
  siteId: SteroidSiteId;
  onSelectSite: (id: SteroidSiteId) => void;
  progress: number;
  onChangeProgress: (v: number) => void;
  showNeedleGuide: boolean;
  onToggleNeedleGuide: () => void;
  viewMode: IndicationViewMode;
  onChangeViewMode: (m: IndicationViewMode) => void;
}

export const SteroidSitesPanel: React.FC<SteroidSitesPanelProps> = ({
  siteId,
  onSelectSite,
  progress,
  onChangeProgress,
  showNeedleGuide,
  onToggleNeedleGuide,
  viewMode,
  onChangeViewMode,
}) => {
  const info = STEROID_SITES.find((i) => i.id === siteId) || STEROID_SITES[0];

  const statusLabel =
    progress < 0.22
      ? '急性红肿渗出期'
      : progress < 0.6
      ? '24–48h 快速消炎中'
      : '无痛康复窗口开启';

  return (
    <>
      <div className="card card-highlight">
        <div className="section-header">
          <div className="section-title">
            <Activity size={15} style={{ color: '#fb7185' }} />
            <span>类固醇精准消炎部位（6类）</span>
          </div>
          <span className="badge" style={{ background: 'rgba(251, 113, 133, 0.16)', color: '#fb7185' }}>
            {info.categoryTag}
          </span>
        </div>

        <div className="indication-grid">
          {STEROID_SITES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`ind-btn ${item.id === siteId ? 'active' : ''}`}
              onClick={() => onSelectSite(item.id)}
            >
              <span className="ind-btn-title">{item.shortName}</span>
              <span className="ind-btn-tag">{item.formulaBadge}</span>
            </button>
          ))}
        </div>

        <div className="slider-row" style={{ marginTop: 4 }}>
          <div className="slider-header">
            <span>消炎吸收进度</span>
            <span style={{ color: '#fb7185' }}>{statusLabel}</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={progress}
            onChange={(e) => onChangeProgress(parseFloat(e.target.value))}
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
              ? '全屏：倍他米松消炎（点此恢复双屏）'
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
          <span className="badge gold">{info.formulaBadge}</span>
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
            <div className="metric-label">起效与窗口</div>
            <div className="metric-val" style={{ fontSize: 11.0, color: '#fbbf24' }}>
              {info.onsetWindow}
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">频次原则</div>
            <div className="metric-val" style={{ fontSize: 11.0 }}>
              {info.coursePlan.split('（')[0]}
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">配比取量</div>
            <div className="metric-val" style={{ fontSize: 11.0, color: '#fb7185' }}>
              {info.formulaBadge}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.8 }}>
          <div>
            <strong>超声定位：</strong>
            <span style={{ color: 'var(--text-muted)' }}>{info.guidanceNote}</span>
          </div>
          <div>
            <strong>无痛窗口康复：</strong>
            <span style={{ color: 'var(--text-muted)' }}>{info.rehabHighlight}</span>
          </div>
        </div>
      </div>
    </>
  );
};
