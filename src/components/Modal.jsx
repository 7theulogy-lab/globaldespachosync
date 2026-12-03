export default function Modal({ title, children, onClose }) {
  return <div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-global-navy/45 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title} onClick={event => event.stopPropagation()} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><div className="modal-panel w-full max-w-sm rounded-2xl border border-global-line bg-white p-5 shadow-xl"><h2 className="mb-4 text-xl font-bold text-global-navy">{title}</h2>{children}</div></div>;
}
