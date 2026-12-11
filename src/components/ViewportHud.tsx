import React from 'react';
import { Camera, MousePointerClick, Pause, Play, RotateCcw } from 'lucide-react';
import type { CameraPreset } from '../three/PrpSceneEngine';

interface ViewportHudProps {
  presets: CameraPreset[];
  activePresetId: string;
  onSelectPreset: (preset: CameraPreset) => void;
  onResetView: () => void;
  playing: boolean;
  onTogglePlay: () => void;
  captionTitle: string;
  hintText?: string;
  extraRightAction?: React.ReactNode;
}

export const ViewportHud: React.FC<ViewportHudProps> = ({
  presets,
  activePresetId,
  onSelectPreset,
  onResetView,
  playing,
  onTogglePlay,
  captionTitle,
  hintText = '左键旋转 · 滚轮缩放 · 点击结构查看标注',
  extraRightAction,
}) => {
  return (
    <>
      <div className="hud-top-left">
        <div className="hud-bar">
          <Camera size={14} style={{ color: 'var(--gold)', marginLeft: 3 }} />
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`hud-btn ${activePresetId === p.id ? 'active' : ''}`}
              onClick={() => onSelectPreset(p)}
            >
              {p.label}
            </button>
          ))}
          <button type="button" className="hud-btn" onClick={onResetView} title="重置视角">
            <RotateCcw size={13} />
            重置
          </button>
        </div>

        <div className="hud-bar" style={{ fontSize: 11.2, color: 'var(--text-muted)' }}>
          <MousePointerClick size={13} style={{ color: 'var(--accent)' }} />
          <span>{hintText}</span>
        </div>
      </div>

      <div className="hud-top-right">
        {extraRightAction}
        <button
          type="button"
          className="btn-pill"
          onClick={onTogglePlay}
          title={playing ? '暂停演示' : '继续演示'}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
          {playing ? '暂停' : '播放'}
        </button>
      </div>

      <div className="viewport-title-pill">{captionTitle}</div>
    </>
  );
};
