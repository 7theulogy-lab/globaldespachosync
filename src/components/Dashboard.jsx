import { useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import DispatchStatus from './DispatchStatus';
import ActionDialog from './ActionDialog';
import Modal from './Modal';
import { Icon } from './ui/Icon';
import { RETAILERS } from '../constants/retailers';
import { dispatchProgress, formatDate, formatDateTime, parseExpected, toLocalDateInput } from '../utils/dispatch';

export default function Dashboard({ dispatches, device, busy, onCreate, onOpen, onMutate, onCopy, onLogout }) {
  const [creating, setCreating] = useState(false);
  const [retailer, setRetailer] = useState(RETAILERS[0]);
  const [expected, setExpected] = useState('');
  const [date, setDate] = useState(toLocalDateInput());
  const [createError, setCreateError] = useState('');
  const [deleting, setDeleting] = useState(null);
  const controller = device.role === 'controller';
  const [dispatchList] = useAutoAnimate({ duration: 180, easing: 'ease-out' });

  const create = async event => {
    event.preventDefault();
    let parsed;
    try { parsed = parseExpected(expected); } catch (error) { setCreateError(error.message); return; }
    if (await onCreate({ retailer, expected_bultos: parsed, dispatch_date: date })) {
      setCreating(false); setExpected(''); setDate(toLocalDateInput()); setCreateError('');
    }
  };

  return <div className="flex min-h-screen flex-1 flex-col bg-global-bg">
    <header className="brand-header">
      <div className="page-width flex items-center gap-4 py-5 sm:gap-6">
        <img src="/globalmarket-logo.png" alt="Globalmarket Enterprise" className="h-16 w-16 shrink-0 rounded-full object-contain sm:h-20 sm:w-20" />
        <div className="min-w-0 flex-1"><p className="text-xs tracking-wide text-white/80">Centro de distribución</p><p className="mt-1 text-xl font-semibold text-white">Despachos</p><p className="mt-1 text-[11px] font-semibold text-white/75">{device.label}</p></div>
        {!controller && <button onClick={() => { setCreateError(''); setCreating(true); }} className="flex min-h-11 items-center gap-1.5 rounded-lg border border-white/40 bg-white/15 px-3 text-sm font-semibold text-white active:bg-white/25"><Icon name="Plus" size={18} /> Nuevo</button>}
        <button onClick={onLogout} aria-label="Cerrar sesión" className="min-h-11 min-w-11 rounded-lg p-2 text-white active:bg-white/15"><Icon name="LogOut" size={19} className="mx-auto" /></button>
      </div>
    </header>

    <main className="page-width flex-1 space-y-4 py-6 sm:py-8">
      <div className="mb-6"><p className="text-xs font-semibold uppercase tracking-wider text-global-blue">{controller ? 'Vista Controlador' : 'Orden y escaneo'}</p><h1 className="mt-2 text-2xl font-bold text-global-navy sm:text-3xl">Control de despachos</h1><p className="mt-2 text-sm text-global-text">Organiza los bultos de cada cliente, pallet por pallet.</p></div>
      <div ref={dispatchList} className="space-y-4">{dispatches.length === 0 ? <div className="rounded-2xl border border-dashed border-global-line bg-white px-5 py-14 text-center text-global-text"><div className="mb-3 flex justify-center opacity-50"><Icon name="ClipboardList" size={48} /></div><p className="text-lg font-medium">No hay despachos activos</p>{!controller && <p className="text-sm">Toca “Nuevo” para comenzar</p>}</div>
        : dispatches.map(dispatch => <DispatchCard key={dispatch.id} dispatch={dispatch} controller={controller} busy={busy} onOpen={onOpen} onMutate={onMutate} onCopy={onCopy} onDelete={() => setDeleting(dispatch)} />)}</div>
    </main>

    {creating ? <Modal title="Nuevo Despacho" onClose={() => setCreating(false)}><form onSubmit={create} className="space-y-4"><div><label htmlFor="new-retailer" className="mb-1 block text-sm font-bold uppercase tracking-wider text-global-text">Retail / Cliente</label><select id="new-retailer" value={retailer} onChange={event => setRetailer(event.target.value)} className="field text-lg">{RETAILERS.map(value => <option key={value}>{value}</option>)}</select></div><div><label htmlFor="new-date" className="mb-1 block text-sm font-bold uppercase tracking-wider text-global-text">Fecha del despacho</label><input id="new-date" type="date" required value={date} onChange={event => setDate(event.target.value)} className="field text-lg" /></div><div><label htmlFor="new-expected" className="mb-1 block text-sm font-bold uppercase tracking-wider text-global-text">Total Bultos (Opcional)</label><input id="new-expected" type="number" min="1" step="1" inputMode="numeric" placeholder="Ej: 150" value={expected} onChange={event => { setExpected(event.target.value); setCreateError(''); }} className="field text-lg" /></div>{createError ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{createError}</p> : null}<div className="mt-6 flex gap-3"><button type="button" onClick={() => setCreating(false)} className="flex-1 rounded-lg bg-slate-100 py-3 font-bold text-global-navy">Cancelar</button><button disabled={busy} className="flex-1 rounded-lg bg-global-blue py-3 font-bold text-white">Crear</button></div></form></Modal> : null}
    {deleting ? <ActionDialog title="Eliminar Despacho" message={`¿Eliminar el despacho ${deleting.retailer} y todos sus datos? Esta acción no se puede deshacer.`} danger busy={busy} confirmLabel="Eliminar" onClose={() => setDeleting(null)} onConfirm={() => onMutate('delete_dispatch', { dispatch_id: deleting.id })} /> : null}
  </div>;
}

function DispatchCard({ dispatch, controller, busy, onOpen, onMutate, onCopy, onDelete }) {
  const { total, status, extra } = dispatchProgress(dispatch);
  const border = { preparing: 'border-l-rose-500', pending: 'border-l-orange-500', dispatched: 'border-l-emerald-500' }[status];
  return <div className={`flex flex-col overflow-hidden rounded-xl border-l-8 bg-white shadow-sm ${border}`}>
    <button type="button" aria-label={`Abrir despacho ${dispatch.retailer}`} className="flex w-full flex-1 items-center justify-between gap-3 p-4 text-left transition-colors active:bg-global-soft" onClick={() => onOpen(dispatch.id)}><div><h2 className="text-xl font-bold uppercase text-global-navy">{dispatch.retailer}</h2><div className="mt-1 flex items-center gap-2 text-sm text-global-text"><Icon name="Clock" size={14} /> {formatDate(dispatch.dispatchDate)}</div>{controller && <p className="mt-2 text-xs text-global-text">Último cambio: <strong className="text-global-navy">{dispatch.updatedBy || 'Sin identificar'}</strong> · {formatDateTime(dispatch.updatedAt)}</p>}</div><div className="text-right"><div className="text-2xl font-bold text-global-blue">{total} <span className="text-sm font-medium text-global-text">/ {dispatch.expectedBultos || '∞'}</span></div><span className="text-xs font-bold uppercase tracking-widest text-global-text">Bultos</span>{extra > 0 && <p className="text-xs text-orange-700">{extra} de más</p>}</div></button>
    <div className="flex items-center justify-between border-t border-global-line bg-white p-2"><DispatchStatus dispatch={dispatch} disabled={busy} onToggle={() => onMutate('toggle_status', { dispatch_id: dispatch.id })} /><div className="flex items-center gap-1">{controller && <button onClick={() => onCopy(dispatch)} className="flex min-h-11 items-center gap-1 rounded px-3 text-xs font-bold text-global-blue active:bg-global-soft"><Icon name="ClipboardList" size={16} /> Copiar Excel</button>}{!controller && <button onClick={onDelete} aria-label="Eliminar despacho" className="min-h-11 min-w-11 rounded-full p-2 text-global-text active:text-rose-500"><Icon name="Trash2" size={18} className="mx-auto" /></button>}</div></div>
  </div>;
}
