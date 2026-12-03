import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ClipboardCopy, Edit3, PackageSearch, ShieldCheck, Trash2 } from 'lucide-react';
import { formatDateTime } from '../utils/dispatch';
import { copyText } from '../utils/excel';
import { playSound } from '../utils/audio';

export default function PalletView({ dispatch, pallet, device, busy, onBack, onMutate, showToast }) {
  const [code, setCode] = useState('');
  const [flash, setFlash] = useState('');
  const inputRef = useRef(null);
  const controller = device.role === 'controller';

  useEffect(() => {
    if (!controller) inputRef.current?.focus();
  }, [controller]);

  const trigger = type => {
    setFlash(type);
    window.setTimeout(() => setFlash(''), 300);
  };

  const add = async event => {
    event.preventDefault();
    const normalized = code.trim().toUpperCase();
    if (!normalized) return;
    if (await onMutate('add_scan', { pallet_id: pallet.id, code: normalized })) {
      setCode(''); playSound('success'); trigger('success'); inputRef.current?.focus();
    } else { playSound('error'); trigger('error'); }
  };

  const edit = async scan => {
    const value = window.prompt('Corregir código:', scan.code)?.trim().toUpperCase();
    if (value && value !== scan.code) await onMutate('edit_scan', { scan_id: scan.id, code: value });
  };

  const remove = async scan => {
    if (window.confirm(`¿Eliminar el código ${scan.code}?`)) await onMutate('delete_scan', { scan_id: scan.id });
  };

  const copyPallet = async () => {
    await copyText(pallet.scans.map(scan => scan.code).join('\n'));
    showToast('Pallet copiado para Excel');
  };

  return (
    <div className={`min-h-screen bg-global-bg ${flash === 'success' ? 'flash-success' : flash === 'error' ? 'flash-error' : ''}`}>
      <header className="brand-header"><div className="page-width flex items-center gap-3 py-4"><button onClick={onBack} aria-label="Volver al despacho" className="rounded-lg bg-white/15 p-3"><ArrowLeft size={22} /></button><div className="min-w-0 flex-1"><p className="text-xs text-white/75">{dispatch.retailer}</p><h1 className="truncate text-xl font-bold uppercase">{pallet.name}</h1></div><div className="rounded-lg bg-white/15 px-4 py-2 text-center"><p className="text-2xl font-bold leading-none">{pallet.scans.length}</p><p className="mt-1 text-[10px] uppercase">Bultos</p></div></div></header>
      <main className="page-width py-5 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-5">
        <div>
          {!controller ? <form onSubmit={add} className="card p-4 sm:p-5"><label htmlFor="scan-code" className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-global-blue"><PackageSearch size={16} /> Leer etiqueta de bulto</label><div className="flex gap-2"><input id="scan-code" ref={inputRef} value={code} onChange={event => setCode(event.target.value)} className="field font-mono text-lg uppercase" autoComplete="off" autoCapitalize="characters" placeholder="Pistolee código aquí..." /><button disabled={busy || !code.trim()} className="btn-primary px-5">OK</button></div></form> : <div className="card flex items-start gap-3 p-4 text-sm text-global-text"><ShieldCheck className="shrink-0 text-global-blue" size={22} /><p><strong className="text-global-navy">Modo Controlador.</strong> Puedes revisar y corregir lecturas existentes, pero no agregar códigos.</p></div>}

          <div className="mb-3 mt-5 flex items-center justify-between"><h2 className="text-sm font-bold uppercase tracking-widest text-global-text">Historial ({pallet.scans.length})</h2>{pallet.scans.length > 0 && <button onClick={copyPallet} className="btn-secondary"><ClipboardCopy size={16} /> Copiar pallet</button>}</div>
          {pallet.scans.length === 0 ? <div className="card border-dashed py-12 text-center text-global-text">Pallet vacío</div> : <div className="card overflow-hidden"><div className="hidden grid-cols-[minmax(0,1fr)_160px_110px_auto] gap-3 border-b border-global-line bg-global-soft px-4 py-3 text-xs font-bold uppercase tracking-wider text-global-text md:grid"><span>Código</span><span>Fecha y hora</span><span>Registrado por</span><span>Acciones</span></div><div className="divide-y divide-global-line">{pallet.scans.map(scan => <div key={scan.id} className="grid gap-2 p-4 md:grid-cols-[minmax(0,1fr)_160px_110px_auto] md:items-center"><p className="break-all font-mono text-lg font-bold">{scan.code}</p><p className="text-xs text-global-text">{formatDateTime(scan.createdAt)}</p><p className="text-sm font-semibold text-global-blue">{scan.createdBy || 'Sin identificar'}</p><div className="flex justify-end gap-1"><button onClick={() => edit(scan)} aria-label={`Editar ${scan.code}`} className="rounded-lg p-3 text-global-blue active:bg-global-soft"><Edit3 size={18} /></button><button onClick={() => remove(scan)} aria-label={`Eliminar ${scan.code}`} className="rounded-lg p-3 text-rose-600 active:bg-rose-50"><Trash2 size={18} /></button></div>{scan.updatedAt !== scan.createdAt && <p className="text-xs text-global-text md:col-span-4">Última corrección: {formatDateTime(scan.updatedAt)} por {scan.updatedBy || 'Sin identificar'}</p>}</div>)}</div></div>}
        </div>
        {controller && <aside className="card mt-5 h-fit p-5 lg:mt-0 lg:sticky lg:top-5"><h2 className="font-bold">Detalle para control</h2><p className="mt-2 text-sm text-global-text">Cada lectura conserva quién la registró y cuándo. Las correcciones también quedan asociadas al dispositivo que las realizó.</p><dl className="mt-4 space-y-3 text-sm"><div><dt className="text-global-text">Despacho</dt><dd className="font-bold">{dispatch.retailer}</dd></div><div><dt className="text-global-text">Pallet</dt><dd className="font-bold">{pallet.name}</dd></div><div><dt className="text-global-text">Bultos</dt><dd className="font-bold">{pallet.scans.length}</dd></div></dl></aside>}
      </main>
    </div>
  );
}
