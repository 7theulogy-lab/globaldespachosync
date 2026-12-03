import { useState } from 'react';
import Modal from './Modal';

export default function ActionDialog({ title, message, inputLabel, initialValue = '', danger = false, busy = false, confirmLabel = 'Confirmar', onClose, onConfirm }) {
  const [value, setValue] = useState(initialValue);

  const submit = async event => {
    event.preventDefault();
    const result = await onConfirm(inputLabel ? value : undefined);
    if (result !== false) onClose();
  };

  return <Modal title={title} onClose={onClose}><form onSubmit={submit}><p className="text-global-text">{message}</p>{inputLabel ? <div className="mt-4"><label htmlFor="action-dialog-input" className="mb-1 block text-sm font-bold text-global-text">{inputLabel}</label><input id="action-dialog-input" autoFocus required value={value} onChange={event => setValue(event.target.value)} className="field text-lg" /></div> : null}<div className="mt-6 flex gap-3"><button type="button" onClick={onClose} disabled={busy} className="flex-1 rounded-lg bg-slate-100 py-3 font-bold text-global-navy active:bg-slate-200 disabled:opacity-50">Cancelar</button><button disabled={busy || (inputLabel && !value.trim())} className={`flex-1 rounded-lg py-3 font-bold text-white disabled:opacity-50 ${danger ? 'bg-rose-600 active:bg-rose-500' : 'bg-global-blue active:bg-global-blue/90'}`}>{confirmLabel}</button></div></form></Modal>;
}
