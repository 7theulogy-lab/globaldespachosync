import { useState } from 'react';
import { ArrowLeft, Box, ChevronRight, ClipboardCopy, Edit3, History, Plus, Search, Trash2, UserRound } from 'lucide-react';
import DispatchStatus from './DispatchStatus';
import Modal from './Modal';
import { RETAILERS } from '../constants/retailers';
import { dispatchProgress, findScanOccurrences, formatDate, formatDateTime, parseExpected } from '../utils/dispatch';

const ACTIVITY_LABELS = {
  create_dispatch: 'Creó el despacho',
  edit_dispatch: 'Modificó los datos del despacho',
  toggle_status: 'Cambió el estado del despacho',
  create_pallet: 'Creó un pallet',
  rename_pallet: 'Renombró un pallet',
  delete_pallet: 'Eliminó un pallet',
  add_scan: 'Agregó un código',
  edit_scan: 'Corrigió un código',
  delete_scan: 'Eliminó un código'
};

function activityDetail(activity) {
  if (activity.action === 'add_scan' || activity.action === 'delete_scan') return activity.details?.code;
  if (activity.action === 'edit_scan') return `${activity.details?.from ?? ''} → ${activity.details?.to ?? ''}`;
  if (activity.action === 'rename_pallet') return activity.details?.name;
  if (activity.action === 'edit_dispatch') return activity.details?.retailer;
  return '';
}

export default function DispatchView({ dispatch, device, busy, onBack, onOpenPallet, onMutate, onCopy }) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(false);
  const [retailer, setRetailer] = useState(dispatch.retailer);
  const [expected, setExpected] = useState(dispatch.expectedBultos ?? '');
  const [date, setDate] = useState(dispatch.dispatchDate);
  const controller = device.role === 'controller';
  const { total, extra } = dispatchProgress(dispatch);
  const results = findScanOccurrences(dispatch, search);

  const saveDetails = async event => {
    event.preventDefault();
    let parsed;
    try { parsed = parseExpected(expected); } catch (error) { window.alert(error.message); return; }
    if (await onMutate('edit_dispatch', { dispatch_id: dispatch.id, retailer, expected_bultos: parsed, dispatch_date: date })) setEditing(false);
  };

  const createPallet = () => onMutate('create_pallet', { dispatch_id: dispatch.id });
  const renamePallet = async pallet => {
    const name = window.prompt('Nuevo nombre del pallet:', pallet.name)?.trim();
    if (name) await onMutate('rename_pallet', { pallet_id: pallet.id, name });
  };
  const deletePallet = async pallet => {
    if (window.confirm(`¿Eliminar ${pallet.name} y todos sus códigos?`)) await onMutate('delete_pallet', { pallet_id: pallet.id });
  };

  return (
    <div className="min-h-screen bg-global-bg">
      <header className="brand-header">
        <div className="page-width py-4 sm:py-5">
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={onBack} aria-label="Volver a despachos" className="rounded-lg bg-white/15 p-3 text-white active:bg-white/25"><ArrowLeft size={22} /></button>
            <div className="min-w-0 flex-1"><p className="text-xs text-white/75">{controller ? 'Vista Controlador' : device.label}</p><h1 className="break-words text-xl font-bold uppercase sm:text-2xl">{dispatch.retailer}</h1></div>
            <DispatchStatus dispatch={dispatch} disabled={busy} onToggle={() => onMutate('toggle_status', { dispatch_id: dispatch.id })} />
          </div>
        </div>
      </header>

      <main className="page-width grid gap-5 py-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:py-7">
        <div className="space-y-5">
          <section className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div><p className="text-xs font-bold uppercase tracking-widest text-global-text">Progreso total</p><p className="mt-1 text-3xl font-bold">{total} <span className="text-base font-medium text-global-text">/ {dispatch.expectedBultos || '∞'} bultos</span></p>{extra > 0 && <p className="text-sm font-semibold text-orange-700">{extra} de más</p>}</div>
              <div className="flex flex-wrap gap-2"><button onClick={() => setEditing(true)} className="btn-secondary"><Edit3 size={17} /> Editar datos</button><button onClick={() => onCopy(dispatch)} className="btn-primary"><ClipboardCopy size={17} /> Copiar Excel</button></div>
            </div>
            <dl className="mt-5 grid gap-3 border-t border-global-line pt-4 text-sm sm:grid-cols-3">
              <div><dt className="text-global-text">Fecha del despacho</dt><dd className="font-bold">{formatDate(dispatch.dispatchDate)}</dd></div>
              <div><dt className="text-global-text">Creado</dt><dd className="font-bold">{formatDateTime(dispatch.createdAt)}</dd><dd className="text-xs text-global-text">{dispatch.createdBy || 'Sin identificar'}</dd></div>
              <div><dt className="text-global-text">Última modificación</dt><dd className="font-bold">{formatDateTime(dispatch.updatedAt)}</dd><dd className="text-xs text-global-text">{dispatch.updatedBy || 'Sin identificar'}</dd></div>
            </dl>
          </section>

          <section className="card p-4">
            <label htmlFor="dispatch-search" className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-global-blue"><Search size={16} /> Buscar código en pallets</label>
            <input id="dispatch-search" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Escribe o escanea un código..." className="field font-mono uppercase" />
            {search.trim() && <div className="mt-3 text-sm">{results.totalOccurrences === 0 ? <p className="rounded-lg bg-rose-50 p-3 font-semibold text-rose-700">No se encontró el código.</p> : <><p className="font-bold">{results.totalOccurrences} coincidencias en {results.totalPallets} pallets</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{results.pallets.map(result => <button key={result.id} onClick={() => onOpenPallet(result.id)} className="flex min-h-11 items-center justify-between rounded-lg bg-global-soft px-3 font-semibold"><span>{result.name}</span><span className="flex items-center gap-1 text-global-blue">{result.count}<ChevronRight size={17} /></span></button>)}</div></>}</div>}
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold uppercase tracking-widest text-global-text">Pallets ({dispatch.pallets.length})</h2>{!controller && <button onClick={createPallet} disabled={busy} className="btn-secondary"><Plus size={17} /> Crear pallet</button>}</div>
            {dispatch.pallets.length === 0 ? <div className="card border-dashed py-12 text-center text-global-text"><Box className="mx-auto mb-2 opacity-40" size={40} />No hay pallets creados</div> : <div className="grid gap-3 md:grid-cols-2">{dispatch.pallets.map(pallet => <article key={pallet.id} className="card overflow-hidden"><button onClick={() => onOpenPallet(pallet.id)} className="flex w-full items-center justify-between p-4 text-left active:bg-global-soft"><div className="flex items-center gap-3"><span className="rounded-lg bg-global-soft p-3 text-global-blue"><Box size={22} /></span><div><h3 className="font-bold">{pallet.name}</h3><p className="text-sm font-semibold text-global-blue">{pallet.scans.length} bultos</p></div></div><ChevronRight className="text-global-text" /></button><div className="flex justify-end gap-2 border-t border-global-line bg-global-bg p-2"><button onClick={() => renamePallet(pallet)} className="btn-secondary min-h-10 px-3 text-xs"><Edit3 size={14} /> Renombrar</button><button onClick={() => deletePallet(pallet)} className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-rose-50 px-3 text-xs font-bold text-rose-700"><Trash2 size={14} /> Eliminar</button></div></article>)}</div>}
          </section>
        </div>

        {controller && <aside className="card h-fit p-5 lg:sticky lg:top-5"><div className="flex items-center gap-2 text-global-blue"><UserRound size={20} /><h2 className="font-bold">Control del despacho</h2></div><p className="mt-3 text-sm text-global-text">Puedes revisar, corregir y copiar la información. El ingreso de códigos está reservado para las PDA.</p><div className="mt-5 flex items-center gap-2 border-b border-global-line pb-3"><History size={18} className="text-global-blue" /><h3 className="text-xs font-bold uppercase tracking-wider text-global-text">Actividad reciente</h3></div>{dispatch.activity?.length ? <ol className="max-h-[34rem] divide-y divide-global-line overflow-y-auto">{dispatch.activity.map(activity => { const detail = activityDetail(activity); return <li key={activity.id} className="py-3"><p className="text-sm font-bold">{ACTIVITY_LABELS[activity.action] ?? 'Actualizó el despacho'}</p>{detail ? <p className="break-all font-mono text-xs text-global-blue">{detail}</p> : null}<p className="mt-1 text-xs text-global-text"><span className="font-bold">{activity.device || 'Sin identificar'}</span> · {formatDateTime(activity.createdAt)}</p></li>; })}</ol> : <p className="py-4 text-sm text-global-text">Todavía no hay movimientos registrados.</p>}</aside>}
      </main>

      {editing && <Modal title="Editar despacho" onClose={() => setEditing(false)}><form onSubmit={saveDetails} className="space-y-4"><div><label htmlFor="edit-retailer" className="mb-1 block text-sm font-bold">Seller</label><select id="edit-retailer" className="field" value={retailer} onChange={event => setRetailer(event.target.value)}>{RETAILERS.map(value => <option key={value}>{value}</option>)}</select></div><div><label htmlFor="edit-date" className="mb-1 block text-sm font-bold">Fecha del despacho</label><input id="edit-date" type="date" required className="field" value={date} onChange={event => setDate(event.target.value)} /></div><div><label htmlFor="edit-expected" className="mb-1 block text-sm font-bold">Total de bultos</label><input id="edit-expected" type="number" min="1" step="1" className="field" value={expected} onChange={event => setExpected(event.target.value)} /></div><div className="flex gap-3 pt-2"><button type="button" onClick={() => setEditing(false)} className="btn-secondary flex-1">Cancelar</button><button disabled={busy} className="btn-primary flex-1">Guardar</button></div></form></Modal>}
    </div>
  );
}
