import React, { useMemo, useRef, useState } from 'react';
import type { IndicationId } from '../data/prpData';
import {
  TIMELINE_LANDMARKS,
  dayToProgress,
  evaluateEfficacyAtDay,
  progressToDay,
} from '../model/efficacyModel';

interface EfficacyChartProps {
  indicationId: IndicationId;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  showBioSubcurves: boolean;
  onToggleBioSubcurves: () => void;
  headerExtra?: React.ReactNode;
  defaultShowProlotherapy?: boolean;
  defaultShowSteroid?: boolean;
}

type CurveKey = 'prp' | 'steroid' | 'ha' | 'prolotherapy' | 'rest';

export const EfficacyChart: React.FC<EfficacyChartProps> = ({
  indicationId,
  selectedDay,
  onSelectDay,
  showBioSubcurves,
  onToggleBioSubcurves,
  headerExtra,
  defaultShowProlotherapy = false,
  defaultShowSteroid = false,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [visibleCurves, setVisibleCurves] = useState<Record<CurveKey, boolean>>({
    prp: true,
    steroid: true,
    ha: !defaultShowProlotherapy,
    prolotherapy: defaultShowProlotherapy,
    rest: false,
  });

  const W = 340;
  const H = 170;
  const padL = 28;
  const padR = 12;
  const padT = 16;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const samples = useMemo(() => {
    const arr = [];
    const N = 64;
    for (let i = 0; i <= N; i++) {
      const p = i / N;
      const d = progressToDay(p);
      arr.push({ p, ...evaluateEfficacyAtDay(d, indicationId) });
    }
    return arr;
  }, [indicationId]);

  const toX = (p: number) => padL + p * plotW;
  const toY = (val: number) => padT + (1 - val / 100) * plotH;

  const buildPath = (getter: (s: (typeof samples)[number]) => number) =>
    samples
      .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(s.p).toFixed(1)} ${toY(getter(s)).toFixed(1)}`)
      .join(' ');

  const prpAreaPath = useMemo(() => {
    const line = buildPath((s) => s.prp);
    return `${line} L ${toX(1).toFixed(1)} ${toY(0).toFixed(1)} L ${toX(0).toFixed(1)} ${toY(0).toFixed(1)} Z`;
  }, [samples]);

  const currP = dayToProgress(selectedDay);
  const currX = toX(currP);
  const currSnap = evaluateEfficacyAtDay(selectedDay, indicationId);

  const scrubFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const viewX = ((clientX - rect.left) / rect.width) * W;
    const p = Math.max(0, Math.min(1, (viewX - padL) / plotW));
    onSelectDay(progressToDay(p));
  };

  const toggleCurve = (k: CurveKey) => {
    setVisibleCurves((prev) => ({ ...prev, [k]: !prev[k] }));
  };

  const crossoverX = toX(dayToProgress(28));
  const peakX = toX(dayToProgress(90));

  return (
    <div className="chart-wrap">
      <div className="section-header" style={{ marginBottom: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span style={{ fontSize: 11.8, fontWeight: 700, whiteSpace: 'nowrap' }}>功效对比曲线</span>
          {headerExtra}
        </div>
        <button
          type="button"
          className={`hud-btn ${showBioSubcurves ? 'active' : ''}`}
          style={{ padding: '2px 6px', fontSize: 10.5 }}
          onClick={onToggleBioSubcurves}
        >
          {showBioSubcurves ? '隐藏生物曲线' : '生物因子曲线'}
        </button>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', height: 'auto', display: 'block', cursor: 'ew-resize', userSelect: 'none' }}
        onPointerDown={(e) => {
          setDragging(true);
          (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          scrubFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (dragging) scrubFromClientX(e.clientX);
        }}
        onPointerUp={() => setDragging(false)}
      >
        <defs>
          <linearGradient id="prpFillGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[20, 40, 60, 80, 100].map((val) => {
          const y = toY(val);
          return (
            <g key={val}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke="currentColor"
                strokeOpacity={0.1}
                strokeDasharray="3 3"
              />
              <text x={padL - 4} y={y + 3} textAnchor="end" fontSize="8" fill="currentColor" opacity={0.5}>
                {val}
              </text>
            </g>
          );
        })}

        <rect x={toX(0)} y={padT} width={toX(dayToProgress(5)) - toX(0)} height={plotH} fill="#fbbf24" opacity={0.07} />
        <rect x={peakX} y={padT} width={toX(1) - peakX} height={plotH} fill="#10b981" opacity={0.06} />

        {TIMELINE_LANDMARKS.map((lm) => {
          const x = toX(dayToProgress(lm.day));
          return (
            <g key={lm.day}>
              <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="currentColor" strokeOpacity={0.08} />
              <text
                x={x}
                y={H - 6}
                textAnchor="middle"
                fontSize="8"
                fill="currentColor"
                opacity={Math.abs(lm.day - selectedDay) < 4 ? 0.95 : 0.55}
                fontWeight={Math.abs(lm.day - selectedDay) < 4 ? 700 : 400}
              >
                {lm.shortLabel}
              </text>
            </g>
          );
        })}

        {showBioSubcurves && (
          <>
            <path
              d={buildPath((s) => s.growthFactors)}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.4"
              strokeDasharray="4 3"
              opacity={0.85}
            />
            <path
              d={buildPath((s) => s.inflammation)}
              fill="none"
              stroke="#ef4444"
              strokeWidth="1.4"
              strokeDasharray="2 2"
              opacity={0.78}
            />
          </>
        )}

        {visibleCurves.rest && (
          <path d={buildPath((s) => s.rest)} fill="none" stroke="#64748b" strokeWidth="1.4" strokeDasharray="4 3" />
        )}
        {visibleCurves.prolotherapy && (
          <path d={buildPath((s) => s.prolotherapy)} fill="none" stroke="#2dd4bf" strokeWidth="1.7" />
        )}
        {visibleCurves.ha && (
          <path d={buildPath((s) => s.ha)} fill="none" stroke="#a78bfa" strokeWidth="1.7" opacity={0.9} />
        )}
        {visibleCurves.steroid && (
          <path
            d={buildPath((s) => s.steroid)}
            fill="none"
            stroke={defaultShowSteroid ? '#fb7185' : '#94a3b8'}
            strokeWidth={defaultShowSteroid ? '2.4' : '1.9'}
            strokeDasharray={defaultShowSteroid ? undefined : '5 3'}
          />
        )}

        {visibleCurves.prp && (
          <>
            <path d={prpAreaPath} fill="url(#prpFillGrad)" />
            <path d={buildPath((s) => s.prp)} fill="none" stroke="var(--gold)" strokeWidth="2.6" strokeLinecap="round" />
          </>
        )}

        <text x={crossoverX + 3} y={padT + 10} fontSize="8" fill="var(--gold)" fontWeight="700">
          W4 交叉
        </text>
        <text x={peakX + 3} y={padT + 10} fontSize="8" fill="var(--emerald)" fontWeight="700">
          3–12月稳态
        </text>

        <line x1={currX} y1={padT} x2={currX} y2={padT + plotH} stroke="var(--gold)" strokeWidth="1.4" />
        {visibleCurves.prp && (
          <circle cx={currX} cy={toY(currSnap.prp)} r="4.5" fill="var(--gold)" stroke="#0f172a" strokeWidth="1.6" />
        )}
        {visibleCurves.prolotherapy && (
          <circle cx={currX} cy={toY(currSnap.prolotherapy)} r="4.2" fill="#2dd4bf" stroke="#0f172a" strokeWidth="1.4" />
        )}
        {visibleCurves.steroid && (
          <circle
            cx={currX}
            cy={toY(currSnap.steroid)}
            r={defaultShowSteroid ? '4.4' : '3.5'}
            fill={defaultShowSteroid ? '#fb7185' : '#94a3b8'}
            stroke="#0f172a"
            strokeWidth={defaultShowSteroid ? '1.5' : '1.1'}
          />
        )}
      </svg>

      <div className="chart-legend">
        <button type="button" className={`legend-chip ${visibleCurves.prp ? 'on' : ''}`} onClick={() => toggleCurve('prp')}>
          <span className="factor-dot" style={{ background: 'var(--gold)' }} />
          PRP ({currSnap.prp.toFixed(0)})
        </button>
        <button
          type="button"
          className={`legend-chip ${visibleCurves.steroid ? 'on' : ''}`}
          onClick={() => toggleCurve('steroid')}
        >
          <span className="factor-dot" style={{ background: defaultShowSteroid ? '#fb7185' : '#94a3b8' }} />
          类固醇 ({currSnap.steroid.toFixed(0)})
        </button>
        <button type="button" className={`legend-chip ${visibleCurves.ha ? 'on' : ''}`} onClick={() => toggleCurve('ha')}>
          <span className="factor-dot" style={{ background: '#a78bfa' }} />
          玻璃酸钠 ({currSnap.ha.toFixed(0)})
        </button>
        <button
          type="button"
          className={`legend-chip ${visibleCurves.prolotherapy ? 'on' : ''}`}
          onClick={() => toggleCurve('prolotherapy')}
        >
          <span className="factor-dot" style={{ background: '#2dd4bf' }} />
          高渗葡萄糖 ({currSnap.prolotherapy.toFixed(0)})
        </button>
        <button type="button" className={`legend-chip ${visibleCurves.rest ? 'on' : ''}`} onClick={() => toggleCurve('rest')}>
          <span className="factor-dot" style={{ background: '#64748b' }} />
          单纯休息
        </button>
      </div>
    </div>
  );
};
