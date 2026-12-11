import React from 'react';
import { Activity, Columns2, Syringe } from 'lucide-react';
import { PROLO_SITES, type ProloSiteId } from '../../data/proloData';
import type { IndicationViewMode } from '../../three/PrpSceneEngine';

interface ProloSitesPanelProps {
  siteId: ProloSiteId;
  onSelectSite: (id: ProloSiteId) => void;
  progress: number;
  onChangeProgress: (v: number) => void;
  showNeedleGuide: boolean;
  onToggleNeedleGuide: () => void;
  viewMode: IndicationViewMode;
  onChangeViewMode: (m: IndicationViewMode) => void;
}

export const ProloSitesPanel: React.FC<ProloSitesPanelProps> = ({
  siteId,
  onSelectSite,
  progress,
  onChangeProgress,
  showNeedleGuide,
  onToggleNeedleGuide,
  viewMode,
  onChangeViewMode,
}) => {
  const info = PROLO_SITES.find((i) => i.id === siteId) || PROLO_SITES[0];
  const isPit = info.mode === 'pit5';

  const statusLabel = isPit
    ? progress < 0.25
      ? '筋膜卡压激惹'
      : progress < 0.65
      ? '5% 液性水分离'
      : '卡压松解稳态'
    : progress < 0.22
    ? '松弛微不稳态'
    : progress < 0.6
    ? '止点多点加固中'
    : '胶原收紧稳态';

  return (
    <>
      <div className="card card-highlight">
        <div className="section-header">
          <div className="section-title">
            <Activity size={15} style={{ color: '#2dd4bf' }} />
            <span>葡萄糖临床适应部位（6类）</span>
          </div>
          <span className="badge" style={{ background: 'rgba(45, 212, 191, 0.16)', color: '#2dd4bf' }}>
            {info.categoryTag}
          </span>
        </div>

        <div className="indication-grid">
          {PROLO_SITES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`ind-btn ${item.id === siteId ? 'active' : ''}`}
              onClick={() => onSelectSite(item.id)}
            >
              <span className="ind-btn-title">{item.shortName}</span>
              <span className="ind-btn-tag">{item.concentrationBadge}</span>
            </button>
          ))}
        </div>

        <div className="slider-row" style={{ marginTop: 4 }}>
          <div className="slider-header">
            <span>{isPit ? '水分离松解进度' : '多疗程加固进度'}</span>
            <span style={{ color: '#2dd4bf' }}>{statusLabel}</span>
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
              ? '全屏：葡萄糖干预（点此恢复双屏）'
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
          <span className="badge emerald">{info.concentrationBadge}</span>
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
            <div className="metric-label">见效节奏</div>
            <div className="metric-val" style={{ fontSize: 11.2, color: '#2dd4bf' }}>
              {info.onsetWindow}
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">常规疗程</div>
            <div className="metric-val" style={{ fontSize: 11.2 }}>
              {info.coursePlan.split('（')[0]}
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">浓度方案</div>
            <div className="metric-val" style={{ fontSize: 11.2, color: 'var(--accent)' }}>
              {info.mode === 'pit5' ? '5% 等渗' : '高渗增生'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.8 }}>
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
