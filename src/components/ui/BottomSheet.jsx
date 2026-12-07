import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/** Sheet that slides up from the bottom. Tap outside or Escape closes it. */
export default function BottomSheet({ title, label, onClose, children, className = '' }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Portal to <body>: a parent with opacity/transform would otherwise trap the sheet under the nav.
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className={`sheet ${className}`} role="dialog" aria-modal="true" aria-label={label || title}
        onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        {title && <h2>{title}</h2>}
        {children}
      </div>
    </div>,
    document.body
  );
}
