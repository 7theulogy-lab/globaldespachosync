import { useEffect, useRef, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import ActionDialog from './ActionDialog';
import { Icon } from './ui/Icon';
import { formatDateTime } from '../utils/dispatch';
import { copyText } from '../utils/excel';
import { playSound } from '../utils/audio';

export default function PalletView({ dispatch, pallet, device, busy, onBack, onMutate, showToast }) {
  const [inputValue, setInputValue] = useState('');
  const [flash, setFlash] = useState('');
  const [scanAction, setScanAction] = useState(null);
  const inputRef = useRef(null);
  const controller = device.role === 'controller';
  const [scanList] = useAutoAnimate({ duration: 150, easing: 'ease-out' });

  useEffect(() => { if (!controller) { const timer = setTimeout(() => inputRef.current?.focus(), 100); return () => clearTimeout(timer); } }, [controller]);
  const keepFocus = () => { if (!controller) inputRef.current?.focus(); };
  const triggerFlash = type => { setFlash(type); window.setTimeout(() => setFlash(''), 300); };

  const add = async event => {
    event.preventDefault();
    const code = inputValue.trim().toUpperCase();
    setInputValue('');
    if (!code) { keepFocus(); return; }
    if (await onMutate('add_scan', { pallet_id: pallet.id, code })) { playSound('success'); triggerFlash('success'); }
    else { setInputValue(code); playSound('error'); triggerFlash('error'); }
    keepFocus();
  };
  const copyPallet = async event => { event.stopPropagation(); if (!pallet.scans.length) return; await copyText(pallet.scans.map(scan => scan.code).join('\n')); showToast('¡Pallet copiado!'); playSound('success'); keepFocus(); };

  return <div className={`page-width flex min-h-screen flex-col py-4 transition-colors duration-200 sm:py-6 ${flash === 'success' ? 'flash-success' : flash === 'error' ? 'flash-error' : 'bg-global-bg'}`} onClick={keepFocus}>
    <header className="flex items-center justify-between gap-3 rounded-xl border border-global-line bg-white p-3 shadow-sm"><button aria-label="Volver al despacho" onClick={onBack} className="rounded-lg bg-global-soft p-3 text-global-blue transition-transform active:scale-95"><Icon name="ArrowLeft" size={24} /></button><div className="flex-1 text-center"><h2 className="text-lg font-bold uppercase tracking-widest text-global-navy">{pallet.name}</h2><p className="text-xs font-bold text-global-text">{dispatch.retailer}</p></div><div className="min-w-[70px] rounded-lg bg-global-soft px-4 py-2 text-center"><div className="text-2xl font-bold leading-none text-global-blue">{pallet.scans.length}</div><div className="mt-1 text-[10px] font-bold uppercase text-global-text">Bultos</div></div></header>

    {!controller ? <form onSubmit={add} className="mt-5 flex-none rounded-xl border border-global-line bg-white p-4 shadow-sm"><label htmlFor="scan-code" className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-global-blue"><Icon name="Box" size={14} /> Leer Etiqueta de Bulto</label><div className="relative"><input id="scan-code" ref={inputRef} type="text" value={inputValue} onChange={event => setInputValue(event.target.value)} placeholder="Pistolee código aquí..." className="w-full rounded-xl border-2 border-global-line bg-white py-4 pl-3 pr-20 font-mono text-xl uppercase text-global-navy outline-none placeholder:text-base placeholder:text-slate-400 focus:border-global-blue" autoComplete="off" autoCapitalize="characters" /><button disabled={busy} className="absolute bottom-2 right-2 top-2 rounded-lg bg-global-blue px-4 font-bold text-white transition-transform active:scale-95">OK</button></div></form> : <div className="mt-5 rounded-xl border border-global-line bg-white p-4 text-sm text-global-text shadow-sm"><strong className="text-global-navy">Modo Controlador:</strong> puedes revisar, corregir o eliminar lecturas existentes.</div>}

    <div className="mb-2 mt-5 flex items-center justify-between gap-2 px-1 py-2"><span className="text-xs font-bold uppercase tracking-widest text-global-text">Historial ({pallet.scans.length})</span>{pallet.scans.length > 0 && <button onClick={copyPallet} className="flex min-h-11 items-center gap-1 rounded-lg bg-global-soft px-3 py-2 text-xs font-semibold text-global-blue transition-transform active:scale-95"><Icon name="ClipboardList" size={14} /> Copiar Pallet</button>}</div>

    <div ref={scanList} className="flex-1 space-y-2 pb-8">{pallet.scans.length === 0 ? <div className="rounded-xl border border-dashed border-global-line bg-white px-4 py-12 text-center text-global-text"><p className="text-lg font-medium">Pallet Vacío</p><p className="mt-2 text-sm">{controller ? 'No hay bultos registrados.' : 'Comience a pistolear bultos.'}</p></div> : pallet.scans.map(scan => <div key={scan.id} className="flex items-center justify-between rounded-lg border border-l-4 border-global-line border-l-global-teal bg-white p-3"><div className="min-w-0"><div className="break-all font-mono text-lg font-bold text-global-navy">{scan.code}</div>{controller && <p className="mt-1 text-xs text-global-text">{scan.createdBy || 'Sin identificar'} · {formatDateTime(scan.createdAt)}{scan.updatedAt !== scan.createdAt ? ` · Corregido por ${scan.updatedBy || 'Sin identificar'}` : ''}</p>}</div><div className="ml-2 flex">{controller && <button aria-label={`Editar ${scan.code}`} onClick={event => { event.stopPropagation(); setScanAction({ type: 'edit', scan }); }} className="rounded-lg bg-global-bg p-3 text-global-blue active:scale-90"><Icon name="Edit3" size={19} /></button>}<button aria-label={`Eliminar lectura ${scan.code}`} onClick={event => { event.stopPropagation(); setScanAction({ type: 'delete', scan }); }} className="rounded-lg bg-global-bg p-3 text-global-text active:scale-90 active:text-rose-500"><Icon name="Trash2" size={20} /></button></div></div>)}</div>
    {scanAction?.type === 'edit' ? <ActionDialog key={scanAction.scan.id} title="Corregir Código" message="Modifica el código registrado." inputLabel="Código" initialValue={scanAction.scan.code} busy={busy} onClose={() => { setScanAction(null); keepFocus(); }} onConfirm={value => onMutate('edit_scan', { scan_id: scanAction.scan.id, code: value.trim().toUpperCase() })} /> : null}
    {scanAction?.type === 'delete' ? <ActionDialog title="Eliminar Bulto" message={`¿Eliminar el bulto ${scanAction.scan.code}? Esta acción no se puede deshacer.`} danger busy={busy} confirmLabel="Eliminar" onClose={() => { setScanAction(null); keepFocus(); }} onConfirm={() => onMutate('delete_scan', { scan_id: scanAction.scan.id })} /> : null}
  </div>;
}
