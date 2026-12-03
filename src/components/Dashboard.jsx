import { useState } from 'react';
import { ClipboardCopy, LogOut, PackagePlus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import DispatchStatus from './DispatchStatus';
import Modal from './Modal';
import { RETAILERS } from '../constants/retailers';
import { dispatchProgress, formatDate, formatDateTime, parseExpected, toLocalDateInput } from '../utils/dispatch';

export default function Dashboard({ dispatches, device, busy, onCreate, onOpen, onMutate, onCopy, onLogout, onRefresh }) {
  const [creating, setCreating] = useState(false);
  const [retailer, setRetailer] = useState(RETAILERS[0]);
  const [expected, setExpected] = useState('');
  const [date, setDate] = useState(toLocalDateInput());
  const controller = device.role === 'controller';

  const create = async event => {
    event.preventDefault();
    let parsed;
    try { parsed = parseExpected(expected); } catch (error) { window.alert(error.message); return; }
    if (await onCreate({ retailer, expected_bultos: parsed, dispatch_date: date })) {
      setCreating(false);
      setExpected('');
      setDate(toLocalDateInput());
    }
  };

  const remove = async dispatch => {
    if (window.confirm(`¿Eliminar el despacho ${dispatch.retailer} y todos sus datos?`)) {
      await onMutate('delete_dispatch', { dispatch_id: dispatch.id });
    }
  };

  return (
    <div className="min-h-screen bg-global-bg">
      <header className="brand-header">
        <div className="page-width flex items-center gap-3 py-4 sm:gap-5 sm:py-5">
          <img src="/globalmarket-logo.png" alt="Globalmarket Enterprise" className="h-14 w-14 rounded-full object-contain sm:h-16 sm:w-16" />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-white/75">Centro de distribución</p>
            <h1 className="truncate text-xl font-semibold">Control de despachos</h1>
            <p className="mt-1 flex items-center gap-1 text-xs text-white/80"><ShieldCheck size={13} /> {device.label}</p>
          </div>
          {!controller && <button onClick={() => setCreating(true)} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/40 bg-white/15 px-3 font-semibold text-white active:bg-white/25"><PackagePlus size={18} /> <span className="hidden sm:inline">Nuevo despacho</span><span className="sm:hidden">Nuevo</span></button>}
          <button onClick={onLogout} aria-label="Cerrar sesión" className="rounded-lg p-3 text-white active:bg-white/15"><LogOut size={20} /></button>
        </div>
      </header>

      <main className="page-width py-6 sm:py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-global-blue">{controller ? 'Vista Controlador' : 'Operación compartida'}</p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">Despachos</h2>
            <p className="mt-1 text-sm text-global-text">{controller ? 'Supervisa, corrige y copia los registros desde el computador.' : 'Los cambios aparecen automáticamente en todas las sesiones.'}</p>
          </div>
          <button onClick={onRefresh} className="btn-secondary"><RefreshCw size={17} /> Actualizar</button>
        </div>

        {dispatches.length === 0 ? (
          <div className="card border-dashed px-5 py-14 text-center text-global-text"><PackagePlus className="mx-auto mb-3 opacity-40" size={44} /><p className="font-semibold">No hay despachos registrados</p></div>
        ) : controller ? (
          <div className="card overflow-hidden">
            <div className="hidden grid-cols-[1.3fr_.8fr_.8fr_.8fr_1.2fr_auto] gap-3 border-b border-global-line bg-global-soft px-5 py-3 text-xs font-bold uppercase tracking-wider text-global-text md:grid">
              <span>Seller</span><span>Fecha</span><span>Progreso</span><span>Estado</span><span>Última modificación</span><span>Acciones</span>
            </div>
            <div className="divide-y divide-global-line">
              {dispatches.map(dispatch => <DispatchRow key={dispatch.id} dispatch={dispatch} busy={busy} onOpen={onOpen} onMutate={onMutate} onCopy={onCopy} controller />)}
            </div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {dispatches.map(dispatch => <DispatchRow key={dispatch.id} dispatch={dispatch} busy={busy} onOpen={onOpen} onMutate={onMutate} onCopy={onCopy} onDelete={() => remove(dispatch)} />)}
          </div>
        )}
      </main>

      {creating && (
        <Modal title="Nuevo despacho" onClose={() => setCreating(false)}>
          <form onSubmit={create} className="space-y-4">
            <div><label htmlFor="new-retailer" className="mb-1 block text-sm font-bold">Seller</label><select id="new-retailer" className="field" value={retailer} onChange={event => setRetailer(event.target.value)}>{RETAILERS.map(value => <option key={value}>{value}</option>)}</select></div>
            <div><label htmlFor="new-date" className="mb-1 block text-sm font-bold">Fecha del despacho</label><input id="new-date" type="date" required className="field" value={date} onChange={event => setDate(event.target.value)} /></div>
            <div><label htmlFor="new-expected" className="mb-1 block text-sm font-bold">Total de bultos (opcional)</label><input id="new-expected" type="number" min="1" step="1" className="field" value={expected} onChange={event => setExpected(event.target.value)} /></div>
            <div className="flex gap-3 pt-2"><button type="button" onClick={() => setCreating(false)} className="btn-secondary flex-1">Cancelar</button><button disabled={busy} className="btn-primary flex-1">Crear</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function DispatchRow({ dispatch, busy, onOpen, onMutate, onCopy, onDelete, controller = false }) {
  const { total, extra } = dispatchProgress(dispatch);
  if (controller) {
    return (
      <div className="grid gap-3 p-4 md:grid-cols-[1.3fr_.8fr_.8fr_.8fr_1.2fr_auto] md:items-center md:px-5">
        <button onClick={() => onOpen(dispatch.id)} className="text-left text-lg font-bold uppercase text-global-navy hover:text-global-blue">{dispatch.retailer}</button>
        <span className="text-sm">{formatDate(dispatch.dispatchDate)}</span>
        <span className="font-bold text-global-blue">{total} / {dispatch.expectedBultos || '∞'}{extra > 0 && <small className="ml-1 text-orange-700">(+{extra})</small>}</span>
        <DispatchStatus dispatch={dispatch} disabled={busy} onToggle={() => onMutate('toggle_status', { dispatch_id: dispatch.id })} />
        <div className="text-xs text-global-text"><p className="font-semibold text-global-navy">{dispatch.updatedBy || 'Sin identificar'}</p><p>{formatDateTime(dispatch.updatedAt)}</p></div>
        <div className="flex gap-2"><button onClick={() => onCopy(dispatch)} className="btn-secondary px-3"><ClipboardCopy size={17} /> Copiar Excel</button><button onClick={() => onOpen(dispatch.id)} className="btn-primary px-3">Abrir</button></div>
      </div>
    );
  }
  return (
    <article className="card overflow-hidden border-l-8 border-l-global-teal">
      <button onClick={() => onOpen(dispatch.id)} className="flex w-full items-center justify-between gap-3 p-4 text-left active:bg-global-soft">
        <div><h3 className="text-xl font-bold uppercase">{dispatch.retailer}</h3><p className="mt-1 text-sm text-global-text">{formatDate(dispatch.dispatchDate)}</p></div>
        <div className="text-right"><p className="text-2xl font-bold text-global-blue">{total} <span className="text-sm text-global-text">/ {dispatch.expectedBultos || '∞'}</span></p>{extra > 0 && <p className="text-xs text-orange-700">{extra} de más</p>}</div>
      </button>
      <div className="flex items-center justify-between border-t border-global-line p-2">
        <DispatchStatus dispatch={dispatch} disabled={busy} onToggle={() => onMutate('toggle_status', { dispatch_id: dispatch.id })} />
        <div className="flex"><button onClick={() => onCopy(dispatch)} aria-label="Copiar para Excel" className="p-3 text-global-blue"><ClipboardCopy size={18} /></button><button onClick={onDelete} aria-label="Eliminar despacho" className="p-3 text-rose-600"><Trash2 size={18} /></button></div>
      </div>
    </article>
  );
}
