import { useState } from 'react';
import { KeyRound, LoaderCircle } from 'lucide-react';

export default function LoginScreen({ onLogin, error, loading }) {
  const [code, setCode] = useState('');
  const submit = async event => {
    event.preventDefault();
    if (await onLogin(code)) setCode('');
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-global-blue to-global-navy p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
        <img src="/globalmarket-logo.png" alt="Globalmarket Enterprise" className="mx-auto mb-5 h-24 w-24 rounded-full object-contain" />
        <p className="text-center text-xs font-semibold uppercase tracking-[.2em] text-global-blue">Control de despachos</p>
        <h1 className="mt-2 text-center text-2xl font-bold text-global-navy">Identificar dispositivo</h1>
        <p className="mt-2 text-center text-sm text-global-text">Ingresa el código de PDA o Controlador.</p>
        <label htmlFor="access-code" className="mt-6 block text-sm font-bold text-global-navy">Código de acceso</label>
        <div className="relative mt-2">
          <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-global-text" size={20} />
          <input id="access-code" type="password" autoComplete="current-password" required autoFocus value={code}
            onChange={event => setCode(event.target.value)} className="field pl-11 text-lg tracking-widest" />
        </div>
        {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p>}
        <button disabled={loading || !code.trim()} className="btn-primary mt-5 w-full">
          {loading && <LoaderCircle className="animate-spin" size={18} />}
          Ingresar
        </button>
      </form>
    </main>
  );
}
