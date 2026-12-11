import React from 'react';
import { Info, X } from 'lucide-react';
import { HA_INSPECT_LIBRARY } from '../data/haData';
import { PROLO_INSPECT_LIBRARY } from '../data/proloData';
import { STEROID_INSPECT_LIBRARY } from '../data/steroidData';
import { INSPECT_LIBRARY } from '../data/prpData';

interface InspectCardProps {
  inspectId: string | null;
  onClose: () => void;
}

export const InspectCard: React.FC<InspectCardProps> = ({ inspectId, onClose }) => {
  if (!inspectId) return null;
  const item =
    INSPECT_LIBRARY[inspectId] ||
    HA_INSPECT_LIBRARY[inspectId] ||
    PROLO_INSPECT_LIBRARY[inspectId] ||
    STEROID_INSPECT_LIBRARY[inspectId];
  if (!item) return null;

  return (
    <div className="inspect-card" role="dialog" aria-label={item.title}>
      <div className="inspect-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Info size={14} style={{ color: 'var(--gold)' }} />
          <strong style={{ fontSize: 13 }}>{item.title}</strong>
          <span className="badge gold">{item.category}</span>
        </div>
        <button type="button" className="inspect-close" onClick={onClose} aria-label="关闭标注">
          <X size={13} />
        </button>
      </div>
      <div className="body-copy" style={{ fontSize: 12.2 }}>
        {item.summary}
      </div>
    </div>
  );
};
