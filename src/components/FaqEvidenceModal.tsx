import React, { useState } from 'react';
import { AlertTriangle, BookOpen, HelpCircle, ShieldCheck, X } from 'lucide-react';
import type { TreatmentModalityId } from '../data/modalities';
import { HA_CARE_GUIDELINES, HA_CLINICAL_REFERENCES, HA_PATIENT_FAQS } from '../data/haData';
import { PROLO_CARE_GUIDELINES, PROLO_CLINICAL_REFERENCES, PROLO_PATIENT_FAQS } from '../data/proloData';
import { STEROID_CARE_GUIDELINES, STEROID_CLINICAL_REFERENCES, STEROID_PATIENT_FAQS } from '../data/steroidData';
import { CARE_GUIDELINES, CLINICAL_REFERENCES, PATIENT_FAQS } from '../data/prpData';

interface FaqEvidenceModalProps {
  open: boolean;
  modality?: TreatmentModalityId;
  initialTab?: 'faq' | 'care' | 'evidence';
  onClose: () => void;
}

export const FaqEvidenceModal: React.FC<FaqEvidenceModalProps> = ({
  open,
  modality = 'prp',
  initialTab = 'faq',
  onClose,
}) => {
  const [tab, setTab] = useState<'faq' | 'care' | 'evidence'>(initialTab);

  if (!open) return null;

  const isHa = modality === 'ha';
  const isProlo = modality === 'prolotherapy';
  const isSteroid = modality === 'steroid';
  const faqs = isHa
    ? HA_PATIENT_FAQS
    : isProlo
    ? PROLO_PATIENT_FAQS
    : isSteroid
    ? STEROID_PATIENT_FAQS
    : PATIENT_FAQS;
  const guidelines = isHa
    ? HA_CARE_GUIDELINES
    : isProlo
    ? PROLO_CARE_GUIDELINES
    : isSteroid
    ? STEROID_CARE_GUIDELINES
    : CARE_GUIDELINES;
  const refs = isHa
    ? HA_CLINICAL_REFERENCES
    : isProlo
    ? PROLO_CLINICAL_REFERENCES
    : isSteroid
    ? STEROID_CLINICAL_REFERENCES
    : CLINICAL_REFERENCES;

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
            <ShieldCheck
              size={17}
              style={{ color: isHa ? 'var(--violet)' : isProlo ? '#2dd4bf' : isSteroid ? '#fb7185' : 'var(--gold)' }}
            />
            <strong style={{ fontSize: 14.5 }}>
              {isHa
                ? '玻璃酸钠 · 治疗须知与依据'
                : isProlo
                ? '高渗葡萄糖 · 治疗须知与依据'
                : isSteroid
                ? '类固醇 / 倍他米松 · 治疗须知与依据'
                : 'PRP · 治疗须知与临床依据'}
            </strong>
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
            {isHa
              ? '术后铺展护理'
              : isProlo
              ? '高渗围注射期注意（禁 NSAIDs）'
              : isSteroid
              ? '结晶反应与窗口期护理'
              : '围注射期注意（禁 NSAIDs）'}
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
            faqs.map((f) => (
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
                  border: isHa
                    ? '1px solid rgba(167, 139, 250, 0.45)'
                    : isProlo
                    ? '1px solid rgba(45, 212, 191, 0.45)'
                    : isSteroid
                    ? '1px solid rgba(251, 113, 133, 0.45)'
                    : '1px solid rgba(239, 68, 68, 0.45)',
                  background: isHa
                    ? 'var(--violet-soft)'
                    : isProlo
                    ? 'rgba(45, 212, 191, 0.12)'
                    : isSteroid
                    ? 'rgba(251, 113, 133, 0.12)'
                    : 'var(--red-soft)',
                  padding: '9px 12px',
                  fontSize: 12.3,
                }}
              >
                <strong
                  style={{
                    color: isHa ? 'var(--violet)' : isProlo ? '#2dd4bf' : isSteroid ? '#fb7185' : 'var(--red)',
                    display: 'block',
                    marginBottom: 2,
                  }}
                >
                  {isHa
                    ? '术后 48 小时温和活动铺展提示'
                    : isProlo
                    ? '高渗加固停 NSAIDs，局部微量不影响全身血糖'
                    : isSteroid
                    ? '24–48 小时短暂结晶反应提示 · 打开无痛康复窗口'
                    : '用药提示：围注射期避开 NSAIDs 类药物'}
                </strong>
                {isHa
                  ? '注射玻璃酸钠无需抽血，也不限制正常抗炎镇痛药；但注射后 48 小时内请避免深蹲、跑跳及过头大重量发力，让凝胶平稳铺展并停留在靶区腔隙。'
                  : isProlo
                  ? '12.5%–25% 高渗葡萄糖依靠轻微渗透压信号唤醒成纤维细胞启动胶原修复，注射前 3–5 天及术后 1–2 周建议暂停布洛芬/塞来昔布等 NSAIDs 类抗炎药；局部点滴微量注射对全身血糖水平影响极微。'
                  : isSteroid
                  ? '倍他米松通常 24–48 小时起效消炎、持续 2–6 周打开无痛康复窗口；约 10–15% 患者头 1–2 天可有轻微一过性结晶酸胀（冰敷即退）。同部位每年一般不超过 2–3 次。'
                  : '布洛芬、双氯芬酸、扶他林、塞来昔布等非甾体抗炎药会抑制血小板聚集与脱颗粒，影响修复信号启动，建议注射前 5–7 天及注射后 1–2 周内暂停使用。'}
              </div>
              {guidelines.map((g) => (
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
            refs.map((r) => (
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
