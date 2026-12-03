import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, LoaderCircle, TriangleAlert } from 'lucide-react';
import Dashboard from './components/Dashboard';
import DispatchView from './components/DispatchView';
import LoginScreen from './components/LoginScreen';
import PalletView from './components/PalletView';
import SetupRequired from './components/SetupRequired';
import { useSharedDispatches } from './hooks/useSharedDispatches';
import { cloudEnabled, displayCloudError, requireData, supabase } from './lib/supabase';
import { copyText, dispatchClipboardText } from './utils/excel';

export default function App() {
  const [device, setDevice] = useState(null);
  const [authLoading, setAuthLoading] = useState(cloudEnabled);
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState({ name: 'dashboard', dispatchId: null, palletId: null });
  const [toast, setToast] = useState(null);
  const { dispatches, loading, error, setError, refresh } = useSharedDispatches(Boolean(device));

  useEffect(() => {
    if (!cloudEnabled) return;
    const bootstrap = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;
        const current = await requireData(supabase.rpc('current_app_device'));
        if (current) setDevice(current);
      } catch (cause) { setAuthError(displayCloudError(cause)); }
      finally { setAuthLoading(false); }
    };
    bootstrap();
  }, []);

  useEffect(() => {
    const onPop = event => setView(event.state?.view ?? { name: 'dashboard', dispatchId: null, palletId: null });
    window.history.replaceState({ view }, '');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = next => {
    window.history.pushState({ view: next }, '');
    setView(next);
  };
  const back = () => window.history.back();

  const login = async code => {
    setAuthLoading(true); setAuthError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) await requireData(supabase.auth.signInAnonymously());
      const claimed = await requireData(supabase.rpc('claim_app_device', { p_code: code.trim() }));
      setDevice(claimed);
      return true;
    } catch (cause) {
      setAuthError(cause?.code === 'P0001' ? 'Código de acceso incorrecto o desactivado.' : displayCloudError(cause));
      return false;
    } finally { setAuthLoading(false); }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setDevice(null);
    setView({ name: 'dashboard', dispatchId: null, palletId: null });
  };

  const mutate = async (action, payload) => {
    if (busy) return false;
    setBusy(true); setError('');
    try {
      await requireData(supabase.rpc('mutate_dispatch', { p_action: action, p_payload: payload }));
      await refresh();
      return true;
    } catch (cause) {
      setError(displayCloudError(cause));
      showToast(displayCloudError(cause), 'error');
      return false;
    } finally { setBusy(false); }
  };

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 2800);
  };

  const copyDispatch = async dispatch => {
    const text = dispatchClipboardText(dispatch);
    if (!text) { showToast('El despacho todavía no tiene códigos', 'error'); return; }
    try { await copyText(text); showToast('Despacho copiado para Excel'); }
    catch { showToast('No se pudo copiar. Revisa los permisos del navegador.', 'error'); }
  };

  const activeDispatch = useMemo(() => dispatches.find(item => item.id === view.dispatchId), [dispatches, view.dispatchId]);
  const activePallet = activeDispatch?.pallets.find(item => item.id === view.palletId);

  if (!cloudEnabled) return <SetupRequired />;
  if (authLoading && !device) return <div className="flex min-h-screen items-center justify-center bg-global-bg text-global-blue"><LoaderCircle className="animate-spin" size={36} /></div>;
  if (!device) return <LoginScreen onLogin={login} error={authError} loading={authLoading} />;

  return (
    <>
      {error && <div role="alert" className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-rose-700 px-4 py-3 text-sm font-semibold text-white"><TriangleAlert size={18} />{error}</div>}
      {loading ? <div className="flex min-h-screen items-center justify-center bg-global-bg text-global-blue"><LoaderCircle className="animate-spin" size={36} /></div>
        : view.name === 'pallet' && activeDispatch && activePallet ? <PalletView dispatch={activeDispatch} pallet={activePallet} device={device} busy={busy} onBack={back} onMutate={mutate} showToast={showToast} />
        : view.name === 'dispatch' && activeDispatch ? <DispatchView dispatch={activeDispatch} device={device} busy={busy} onBack={back} onOpenPallet={palletId => navigate({ name: 'pallet', dispatchId: activeDispatch.id, palletId })} onMutate={mutate} onCopy={copyDispatch} />
        : <Dashboard dispatches={dispatches} device={device} busy={busy} onCreate={payload => mutate('create_dispatch', payload)} onOpen={dispatchId => navigate({ name: 'dispatch', dispatchId, palletId: null })} onMutate={mutate} onCopy={copyDispatch} onLogout={logout} onRefresh={refresh} />}
      {toast && <div className={`fixed left-1/2 top-4 z-[70] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-2 rounded-xl px-4 py-3 font-bold shadow-xl ${toast.type === 'error' ? 'bg-rose-700 text-white' : 'bg-emerald-500 text-slate-950'}`}>{toast.type === 'error' ? <TriangleAlert size={20} /> : <CheckCircle2 size={20} />}{toast.message}</div>}
    </>
  );
}
