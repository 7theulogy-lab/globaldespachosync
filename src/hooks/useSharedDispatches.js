import { useCallback, useEffect, useRef, useState } from 'react';
import { displayCloudError, requireData, supabase } from '../lib/supabase';

export function useSharedDispatches(enabled) {
  const [dispatches, setDispatches] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState('');
  const request = useRef(0);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    const current = ++request.current;
    try {
      const data = await requireData(supabase.rpc('shared_dispatch_snapshot'));
      if (current === request.current) {
        setDispatches(data?.dispatches ?? []);
        setError('');
        setLoading(false);
      }
    } catch (cause) {
      if (current === request.current) {
        setError(displayCloudError(cause));
        setLoading(false);
      }
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    const channel = supabase
      .channel('shared-dispatches')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dispatches' }, refresh)
      .subscribe();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 8000);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      supabase.removeChannel(channel);
    };
  }, [enabled, refresh]);

  return { dispatches, loading, error, setError, refresh };
}
