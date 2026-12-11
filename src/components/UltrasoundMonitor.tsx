import React, { useEffect, useRef } from 'react';
import { Radio } from 'lucide-react';

interface UltrasoundMonitorProps {
  prepProgress: number;
  visible: boolean;
  mode?: 'prp' | 'ha' | 'prolo' | 'steroid';
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export const UltrasoundMonitor: React.FC<UltrasoundMonitorProps> = ({
  prepProgress,
  visible,
  mode = 'prp',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // 1. Deep B-Mode dark background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#09111b');
    bg.addColorStop(1, '#02050a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 2. Subtle acoustic speckle texture
    for (let i = 0; i < 650; i++) {
      const rx = ((Math.sin(i * 17.13) * 0.5 + 0.5) * W) | 0;
      const ry = ((Math.cos(i * 41.77) * 0.5 + 0.5) * H) | 0;
      const alpha = 0.04 + ((i % 7) / 7) * 0.08;
      ctx.fillStyle = `rgba(203, 213, 225, ${alpha})`;
      ctx.fillRect(rx, ry, 2, 1);
    }

    // 3. Epidermis & Subcutaneous tissue layers
    ctx.fillStyle = 'rgba(226, 232, 240, 0.25)';
    ctx.fillRect(0, 8, W, 5);
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.55)';
    ctx.lineWidth = 1.2;
    for (let y = 18; y < 44; y += 7) {
      ctx.beginPath();
      ctx.moveTo(10, y);
      ctx.quadraticCurveTo(W * 0.5, y + Math.sin(y) * 2.5, W - 10, y);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.stroke();
    }

    // 4. Longitudinal Tendon Band (bright parallel fibrillar echotexture)
    const tendonTop = 48;
    const tendonBot = 104;
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.fillRect(0, tendonTop, W, tendonBot - tendonTop);
    for (let y = tendonTop + 4; y < tendonBot - 2; y += 4.5) {
      ctx.strokeStyle = y % 9 < 4.5 ? 'rgba(241, 245, 249, 0.42)' : 'rgba(203, 213, 225, 0.26)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y + Math.sin(y * 0.5) * 1.2);
      ctx.stroke();
    }

    // 5. Target space: PRP targets intrasubstance cleft; HA & Steroid target gliding space ABOVE tendon (avoiding tendon core); Prolo targets bony enthesis junction
    const isHa = mode === 'ha';
    const isProlo = mode === 'prolo';
    const isSteroid = mode === 'steroid';
    const lesionX = isProlo ? W * 0.56 : W * 0.52;
    const lesionY = isHa || isSteroid ? tendonTop - 8 : isProlo ? 114 : (tendonTop + tendonBot) * 0.5;
    const delivery =
      isHa || isProlo || isSteroid ? smoothstep(0.68, 0.96, prepProgress) : smoothstep(0.85, 0.99, prepProgress);

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(
      lesionX,
      lesionY,
      isHa || isSteroid ? 44 + delivery * 18 : isProlo ? 28 + delivery * 10 : 34,
      isHa || isSteroid ? 6 + delivery * 9 : isProlo ? 9 + delivery * 4 : 14,
      0,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = isHa
      ? `rgba(139, 92, 246, ${0.32 + delivery * 0.45})`
      : isProlo
      ? `rgba(45, 212, 191, ${0.28 + delivery * 0.48})`
      : isSteroid
      ? `rgba(251, 113, 133, ${0.35 + (1 - delivery * 0.55) * 0.32})`
      : 'rgba(3, 7, 14, 0.88)';
    ctx.fill();
    ctx.strokeStyle = isHa
      ? 'rgba(167, 139, 250, 0.65)'
      : isProlo
      ? 'rgba(45, 212, 191, 0.7)'
      : isSteroid
      ? 'rgba(251, 191, 36, 0.72)'
      : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // 6. Color Doppler Neurovascular Marker (Right edge — safely avoided!)
    const nvX = W * 0.83;
    const nvY = 44;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.setLineDash([3, 2]);
    ctx.strokeRect(nvX - 18, nvY - 12, 36, 24);
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(nvX - 4, nvY, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(nvX + 7, nvY + 2, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.85)';
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9px sans-serif';
    ctx.fillText('血管神经', nvX - 19, nvY - 15);
    ctx.restore();

    // 7. Hyperechoic Cortical Bone Line + Posterior Acoustic Shadow
    const boneY = 122;
    const boneGrad = ctx.createLinearGradient(0, boneY, 0, H);
    boneGrad.addColorStop(0, 'rgba(2, 6, 12, 0.95)');
    boneGrad.addColorStop(1, 'rgba(2, 6, 12, 1)');
    ctx.fillStyle = boneGrad;
    ctx.fillRect(0, boneY, W, H - boneY);

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, boneY + 3);
    ctx.quadraticCurveTo(W * 0.5, boneY - 4, W, boneY + 5);
    ctx.stroke();

    // 8. Real-time Hyperechoic In-Plane Needle Shaft & Tip
    const advance =
      isHa || isProlo || isSteroid ? smoothstep(0.36, 0.66, prepProgress) : smoothstep(0.76, 0.9, prepProgress);
    const startX = 12;
    const startY = 14;
    const tipX = startX + (lesionX - startX) * advance;
    const tipY = startY + (lesionY - startY) * advance;

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Bright bevel tip reflection
    ctx.fillStyle = isHa ? '#c4b5fd' : isProlo ? '#5eead4' : isSteroid ? '#fbbf24' : '#fde047';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 9. Echogenic injectate spreading
    if (delivery > 0.04) {
      for (let i = 0; i < 16; i++) {
        const ang = i * 2.1;
        const rad = delivery * (4 + (i % 5) * (isHa || isSteroid ? 6.2 : 4.5));
        const bx = lesionX + Math.cos(ang) * rad * (isHa || isSteroid ? 1.85 : 1.4);
        const by = lesionY + Math.sin(ang) * rad * (isHa || isSteroid ? 0.38 : 0.55);
        ctx.fillStyle = isHa
          ? `rgba(196, 181, 253, ${0.42 + delivery * 0.48})`
          : isProlo
          ? `rgba(94, 234, 212, ${0.44 + delivery * 0.46})`
          : isSteroid
          ? `rgba(254, 240, 138, ${0.48 + delivery * 0.44})`
          : `rgba(253, 224, 71, ${0.4 + delivery * 0.5})`;
        ctx.beginPath();
        ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Depth scale ticks on right edge
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.font = '8.5px monospace';
    [1, 2, 3].forEach((cm) => {
      const y = cm * 42;
      ctx.fillRect(W - 6, y, 5, 1);
      ctx.fillText(`${cm}cm`, W - 26, y + 3);
    });
  }, [prepProgress, visible, mode]);

  if (!visible) return null;

  return (
    <div className="us-monitor" aria-label="超声引导实时切面">
      <div className="us-monitor-head">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <Radio size={12} style={{ color: '#38bdf8' }} />
          <strong>
            {mode === 'ha'
              ? 'B 超滑动间隙切面'
              : mode === 'prolo'
              ? 'B 超止点引导切面'
              : mode === 'steroid'
              ? 'B 超腱鞘/滑囊切面'
              : 'B 超实时切面'}
          </strong>
        </span>
        <span style={{ fontSize: 10, color: '#94a3b8' }}>
          {mode === 'ha'
            ? '腱外/滑囊隙水分离 · 避血管神经'
            : mode === 'prolo'
            ? '骨止点分点注药 · 避血管神经'
            : mode === 'steroid'
            ? '鞘内避肌腱 · 避血管神经'
            : '平面内进针 · 避让血管神经'}
        </span>
      </div>
      <canvas ref={canvasRef} width={272} height={152} style={{ display: 'block', width: '100%', height: 'auto' }} />
    </div>
  );
};
