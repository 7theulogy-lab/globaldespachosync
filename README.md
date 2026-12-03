# Global Despacho Sync

Aplicación compartida para gestionar despachos desde dos PDA y una sesión de Controlador. Vercel sirve la PWA y Supabase almacena los datos, valida permisos y actualiza las demás sesiones.

## Funciones

- Acceso mediante códigos para `PDA 1`, `PDA 2` y `Controlador`.
- Despachos, pallets y lecturas compartidos entre dispositivos.
- Vista PDA táctil para crear despachos, pallets y pistolear códigos.
- Vista Controlador adaptable a PC, sin permiso para agregar códigos.
- Fecha operacional automática y editable sin perder la fecha real de creación.
- Trazabilidad de creación, corrección y última modificación por dispositivo.
- Estados Preparando, Pendiente y Despachado.
- Búsqueda de códigos en todos los pallets.
- `Copiar Excel` conserva una línea vacía entre pallets.
- No existe un botón de sincronización: cada cambio se guarda automáticamente.

## Desarrollo

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm dev
```

La comprobación contra el proyecto Supabase real se ejecuta con `pnpm test:e2e` después de definir `TEST_PDA1_CODE`, `TEST_PDA2_CODE` y `TEST_CONTROLLER_CODE` en la sesión de terminal. La prueba crea un despacho temporal, valida Realtime y permisos, y lo elimina al terminar.

Copia `.env.example` a `.env.local` y configura:

```text
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Ambas variables son configuración pública del cliente. Nunca uses una clave `secret` o `service_role` en variables `VITE_`.

## Configurar Supabase

1. Crea un proyecto y habilita **Anonymous Sign-Ins** en Authentication.
2. Vincula el repositorio mediante Supabase CLI o abre el SQL Editor.
3. Aplica la migración de `supabase/migrations`.
4. En el SQL Editor, crea los tres accesos reemplazando los valores de ejemplo:

```sql
select private.configure_device('PDA 1', 'pda', 'CODIGO-SEGURO-PDA-1');
select private.configure_device('PDA 2', 'pda', 'CODIGO-SEGURO-PDA-2');
select private.configure_device('Controlador', 'controller', 'CODIGO-SEGURO-CONTROLADOR');
```

Los códigos quedan almacenados como hashes. No los agregues al repositorio ni a archivos `.env` del frontend.

## Permisos

- Las PDA pueden crear y eliminar despachos, crear pallets y agregar códigos.
- El Controlador puede editar datos, fechas, estados, pallets y lecturas existentes, pero no crear despachos, pallets ni códigos.
- Las tablas permiten lectura únicamente a sesiones asociadas a un dispositivo activo.
- Todas las modificaciones pasan por una función transaccional que vuelve a validar el rol en la base de datos.

## Vercel

Conecta este repositorio a un proyecto Vercel y agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en Development, Preview y Production. El comando de construcción es `pnpm build` y la salida es `dist`.
