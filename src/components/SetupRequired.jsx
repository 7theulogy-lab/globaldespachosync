import { CloudCog } from 'lucide-react';

export default function SetupRequired() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-global-bg p-4">
      <section className="card max-w-lg p-6 text-center sm:p-8">
        <CloudCog className="mx-auto text-global-blue" size={48} />
        <h1 className="mt-4 text-2xl font-bold">Falta conectar Supabase</h1>
        <p className="mt-3 text-global-text">Configura <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> para iniciar la aplicación compartida.</p>
        <p className="mt-3 text-sm text-global-text">La aplicación no usa memoria local como respaldo para evitar que las PDA vuelvan a trabajar con datos independientes.</p>
      </section>
    </main>
  );
}
