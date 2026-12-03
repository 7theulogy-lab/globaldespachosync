import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const cloudEnabled = Boolean(url && key);
export const supabase = cloudEnabled
  ? createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    })
  : null;

export async function requireData(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export function displayCloudError(error) {
  if (!navigator.onLine) return 'Sin conexión. El cambio no se guardó; revisa internet e intenta nuevamente.';
  if (error?.code === '23505') return 'Ese registro ya existe. Actualiza la información e intenta nuevamente.';
  if (error?.code === '42501') return 'La sesión no tiene permiso para realizar esta acción.';
  return error?.message || 'No se pudo completar la operación. Intenta nuevamente.';
}
