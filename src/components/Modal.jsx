import { X } from 'lucide-react';

export default function Modal({ title, children, onClose, actions }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-global-navy/45 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-global-line px-5 py-4">
          <h2 className="text-xl font-bold text-global-navy">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-2 text-global-text active:bg-global-soft"><X size={20} /></button>
        </div>
        <div className="p-5">{children}</div>
        {actions && <div className="flex gap-3 border-t border-global-line bg-global-bg p-4">{actions}</div>}
      </div>
    </div>
  );
}
