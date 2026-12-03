import { dispatchProgress } from '../utils/dispatch';

const styles = {
  preparing: 'border-rose-400 bg-rose-500 text-white',
  pending: 'border-orange-400 bg-orange-500 text-slate-950',
  dispatched: 'border-emerald-400 bg-emerald-500 text-slate-950'
};

const labels = { preparing: 'Preparando', pending: 'Pendiente', dispatched: 'Despachado' };

export default function DispatchStatus({ dispatch, onToggle, disabled = false }) {
  const { status } = dispatchProgress(dispatch);
  return (
    <button type="button" onClick={onToggle} disabled={disabled}
      aria-label={`${labels[status]}. ${status === 'dispatched' ? 'Revertir despacho' : 'Marcar como despachado'}`}
      className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-bold disabled:opacity-60 ${styles[status]}`}>
      {labels[status]}
    </button>
  );
}
