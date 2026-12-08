import React, { useState } from 'react';
import { AlertTriangle, BookOpen, HelpCircle, ShieldCheck, X } from 'lucide-react';
import { CARE_GUIDELINES, CLINICAL_REFERENCES, PATIENT_FAQS } from '../data/prpData';

interface FaqEvidenceModalProps {
  open: boolean;
  initialTab?: 'faq' | 'care' | 'evidence';
  onClose: () => void;
}

export const FaqEvidenceModal: React.FC<FaqEvidenceModalProps> = ({
  open,
  initialTab = 'faq',
  onClose,
}) => {
  const [tab, setTab] = useState<'faq' | 'care' | 'evidence'>(initialTab);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-box"
        role="dialog"
        aria-modal="true"
        aria-label="常见问题与注意事项"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldCheck size={17} style={{ color: 'var(--gold)' }} />
            <strong style={{ fontSize: 14.5 }}>治疗须知与临床依据</strong>
          </div>
          <button type="button" className="inspect-close" onClick={onClose} aria-label="关闭弹窗">
            <X size={14} />
          </button>
        </div>

        <div style={{ padding: '10px 18px 0', borderBottom: '1px solid var(--border)', display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`hud-btn ${tab === 'faq' ? 'active' : ''}`}
            onClick={() => setTab('faq')}
          >
            <HelpCircle size={13} />
            常见问题
          </button>
          <button
            type="button"
            className={`hud-btn ${tab === 'care' ? 'active' : ''}`}
            onClick={() => setTab('care')}
          >
            <AlertTriangle size={13} />
            围注射期注意（禁 NSAIDs）
          </button>
          <button
            type="button"
            className={`hud-btn ${tab === 'evidence' ? 'active' : ''}`}
            onClick={() => setTab('evidence')}
          >
            <BookOpen size={13} />
            参考文献
          </button>
        </div>

        <div className="modal-body">
          {tab === 'faq' &&
            PATIENT_FAQS.map((f) => (
              <div key={f.id} className="card">
                <div className="section-header">
                  <strong style={{ fontSize: 13 }}>{f.question}</strong>
                  <span className="badge gold">{f.tag}</span>
                </div>
                <div className="body-copy" style={{ fontSize: 12.4 }}>
                  {f.answer}
                </div>
              </div>
            ))}

          {tab === 'care' && (
            <>
              <div
                style={{
                  borderRadius: 8,
                  border: '1px solid rgba(239, 68, 68, 0.45)',
                  background: 'var(--red-soft)',
                  padding: '9px 12px',
                  fontSize: 12.3,
                }}
              >
                <strong style={{ color: 'var(--red)', display: 'block', marginBottom: 2 }}>
                  用药提示：围注射期避开 NSAIDs 类药物
                </strong>
                布洛芬、双氯芬酸、扶他林、塞来昔布等非甾体抗炎药会抑制血小板聚集与脱颗粒，影响修复信号启动，建议注射前 5–7 天及注射后 1–2 周内暂停使用。
              </div>
              {CARE_GUIDELINES.map((g) => (
                <div key={g.phase} className="card">
                  <div className="section-header">
                    <strong>{g.phase}</strong>
                    <span className="badge">{g.timing}</span>
                  </div>
                  <ul style={{ paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.3 }}>
                    {g.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                  {g.warning && (
                    <div style={{ fontSize: 11.8, color: 'var(--gold)', fontWeight: 600 }}>
                      提示：{g.warning}
                    </div>
                  )}
                </div>
              ))}
            </>
          )}

          {tab === 'evidence' &&
            CLINICAL_REFERENCES.map((r) => (
              <div key={r.id} className="card">
                <strong style={{ fontSize: 12.6, color: 'var(--accent)' }}>{r.citation}</strong>
                <div className="body-copy" style={{ fontSize: 12.2 }}>
                  {r.summary}
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
