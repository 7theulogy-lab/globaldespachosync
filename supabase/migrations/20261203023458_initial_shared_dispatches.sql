create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.app_devices (
  id uuid primary key default gen_random_uuid(),
  label text not null unique check (length(btrim(label)) between 1 and 50),
  role text not null check (role in ('pda', 'controller')),
  code_hash text not null,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.dispatches (
  id uuid primary key default gen_random_uuid(),
  retailer text not null check (length(btrim(retailer)) between 1 and 80),
  expected_bultos integer check (expected_bultos is null or expected_bultos > 0),
  status text not null default 'pending' check (status in ('pending', 'dispatched')),
  dispatch_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.app_devices(id) on delete set null,
  updated_by uuid references public.app_devices(id) on delete set null
);

create table public.pallets (
  id uuid primary key default gen_random_uuid(),
  dispatch_id uuid not null references public.dispatches(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  position integer not null check (position > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.app_devices(id) on delete set null,
  updated_by uuid references public.app_devices(id) on delete set null,
  unique (dispatch_id, position)
);

create table public.scans (
  id uuid primary key default gen_random_uuid(),
  pallet_id uuid not null references public.pallets(id) on delete cascade,
  code text not null check (code = upper(btrim(code)) and length(code) between 1 and 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.app_devices(id) on delete set null,
  updated_by uuid references public.app_devices(id) on delete set null
);

create table public.dispatch_audit (
  id bigint generated always as identity primary key,
  dispatch_id uuid references public.dispatches(id) on delete cascade,
  pallet_id uuid,
  scan_id uuid,
  action text not null,
  device_id uuid references public.app_devices(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index dispatches_date_idx on public.dispatches (dispatch_date desc, created_at desc);
create index pallets_dispatch_idx on public.pallets (dispatch_id, position);
create index scans_pallet_idx on public.scans (pallet_id, created_at desc);
create index scans_code_idx on public.scans (code);
create index audit_dispatch_idx on public.dispatch_audit (dispatch_id, created_at desc);

alter table public.app_devices enable row level security;
alter table public.dispatches enable row level security;
alter table public.pallets enable row level security;
alter table public.scans enable row level security;
alter table public.dispatch_audit enable row level security;

revoke all on public.app_devices, public.dispatches, public.pallets, public.scans, public.dispatch_audit from public, anon, authenticated;
grant select on public.dispatches to authenticated;

create or replace function private.has_active_device()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.app_devices
    where auth_user_id = (select auth.uid()) and active
  );
$$;

revoke all on function private.has_active_device() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.has_active_device() to authenticated;

create policy "Active devices can read dispatches" on public.dispatches
  for select to authenticated using (private.has_active_device());

create or replace function private.require_device()
returns public.app_devices
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v_device public.app_devices;
begin
  select * into v_device
  from public.app_devices
  where auth_user_id = (select auth.uid()) and active;
  if not found then
    raise exception 'Sesión de dispositivo no autorizada' using errcode = '42501';
  end if;
  return v_device;
end;
$$;

revoke all on function private.require_device() from public, anon, authenticated;

create or replace function private.configure_device(p_label text, p_role text, p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  if p_role not in ('pda', 'controller') or length(btrim(p_label)) not between 1 and 50 or length(p_code) not between 4 and 80 then
    raise exception 'Configuración de dispositivo inválida';
  end if;
  insert into public.app_devices (label, role, code_hash)
  values (btrim(p_label), p_role, extensions.crypt(p_code, extensions.gen_salt('bf')))
  on conflict (label) do update set
    role = excluded.role,
    code_hash = excluded.code_hash,
    auth_user_id = null,
    active = true,
    updated_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function private.configure_device(text, text, text) from public, anon, authenticated;

create or replace function public.claim_app_device(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_device public.app_devices;
begin
  if (select auth.uid()) is null then
    raise exception 'Debes iniciar una sesión anónima primero' using errcode = '42501';
  end if;
  select * into v_device
  from public.app_devices
  where active and code_hash = extensions.crypt(p_code, code_hash)
  limit 1;
  if not found then raise exception 'Código inválido'; end if;

  update public.app_devices set auth_user_id = null, updated_at = now()
  where auth_user_id = (select auth.uid()) and id <> v_device.id;
  update public.app_devices set
    auth_user_id = (select auth.uid()), last_seen_at = now(), updated_at = now()
  where id = v_device.id;

  return jsonb_build_object('id', v_device.id, 'label', v_device.label, 'role', v_device.role);
end;
$$;

create or replace function public.current_app_device()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', id, 'label', label, 'role', role)
  from public.app_devices
  where auth_user_id = (select auth.uid()) and active
  limit 1;
$$;

create or replace function public.shared_dispatch_snapshot()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v_result jsonb;
begin
  if not private.has_active_device() then
    raise exception 'Sesión de dispositivo no autorizada' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'dispatches', coalesce(jsonb_agg(
      jsonb_build_object(
        'id', d.id,
        'retailer', d.retailer,
        'expectedBultos', d.expected_bultos,
        'status', d.status,
        'dispatchDate', d.dispatch_date,
        'createdAt', d.created_at,
        'updatedAt', d.updated_at,
        'createdBy', creator.label,
        'updatedBy', updater.label,
        'pallets', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', p.id,
              'name', p.name,
              'position', p.position,
              'createdAt', p.created_at,
              'updatedAt', p.updated_at,
              'createdBy', pc.label,
              'updatedBy', pu.label,
              'scans', coalesce((
                select jsonb_agg(
                  jsonb_build_object(
                    'id', s.id,
                    'code', s.code,
                    'createdAt', s.created_at,
                    'updatedAt', s.updated_at,
                    'createdBy', sc.label,
                    'updatedBy', su.label
                  ) order by s.created_at desc
                )
                from public.scans s
                left join public.app_devices sc on sc.id = s.created_by
                left join public.app_devices su on su.id = s.updated_by
                where s.pallet_id = p.id
              ), '[]'::jsonb)
            ) order by p.position
          )
          from public.pallets p
          left join public.app_devices pc on pc.id = p.created_by
          left join public.app_devices pu on pu.id = p.updated_by
          where p.dispatch_id = d.id
        ), '[]'::jsonb),
        'activity', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', recent.id,
            'action', recent.action,
            'device', recent.device,
            'details', recent.details,
            'createdAt', recent.created_at
          ) order by recent.created_at desc)
          from (
            select a.id, a.action, ad.label as device, a.details, a.created_at
            from public.dispatch_audit a
            left join public.app_devices ad on ad.id = a.device_id
            where a.dispatch_id = d.id
            order by a.created_at desc
            limit 20
          ) recent
        ), '[]'::jsonb)
      ) order by d.dispatch_date desc, d.created_at desc
    ), '[]'::jsonb)
  ) into v_result
  from public.dispatches d
  left join public.app_devices creator on creator.id = d.created_by
  left join public.app_devices updater on updater.id = d.updated_by;

  return v_result;
end;
$$;

create or replace function public.mutate_dispatch(p_action text, p_payload jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_device public.app_devices;
  v_dispatch uuid;
  v_pallet uuid;
  v_scan uuid;
  v_retailer text;
  v_name text;
  v_code text;
  v_expected integer;
  v_date date;
  v_position integer;
  v_old_code text;
  v_duplicates_allowed boolean;
begin
  v_device := private.require_device();
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then raise exception 'Datos inválidos'; end if;

  if v_device.role = 'controller' and p_action not in (
    'edit_dispatch', 'toggle_status', 'rename_pallet', 'delete_pallet', 'edit_scan', 'delete_scan'
  ) then
    raise exception 'El Controlador no puede crear despachos, pallets ni códigos' using errcode = '42501';
  end if;

  if p_action = 'create_dispatch' then
    v_retailer := btrim(p_payload->>'retailer');
    v_expected := nullif(p_payload->>'expected_bultos', '')::integer;
    v_date := (p_payload->>'dispatch_date')::date;
    if length(v_retailer) not between 1 and 80 or (v_expected is not null and v_expected < 1) then raise exception 'Datos del despacho inválidos'; end if;
    insert into public.dispatches (retailer, expected_bultos, dispatch_date, created_by, updated_by)
    values (v_retailer, v_expected, v_date, v_device.id, v_device.id) returning id into v_dispatch;
    insert into public.dispatch_audit (dispatch_id, action, device_id, details)
    values (v_dispatch, 'create_dispatch', v_device.id, jsonb_build_object('retailer', v_retailer));

  elsif p_action = 'edit_dispatch' then
    v_dispatch := (p_payload->>'dispatch_id')::uuid;
    v_retailer := btrim(p_payload->>'retailer');
    v_expected := nullif(p_payload->>'expected_bultos', '')::integer;
    v_date := (p_payload->>'dispatch_date')::date;
    if length(v_retailer) not between 1 and 80 or (v_expected is not null and v_expected < 1) then raise exception 'Datos del despacho inválidos'; end if;
    update public.dispatches set retailer = v_retailer, expected_bultos = v_expected,
      dispatch_date = v_date, updated_at = now(), updated_by = v_device.id
    where id = v_dispatch;
    if not found then raise exception 'El despacho ya no existe'; end if;
    insert into public.dispatch_audit (dispatch_id, action, device_id, details)
    values (v_dispatch, 'edit_dispatch', v_device.id, jsonb_build_object('retailer', v_retailer, 'dispatch_date', v_date));

  elsif p_action = 'toggle_status' then
    v_dispatch := (p_payload->>'dispatch_id')::uuid;
    update public.dispatches set status = case when status = 'dispatched' then 'pending' else 'dispatched' end,
      updated_at = now(), updated_by = v_device.id where id = v_dispatch;
    if not found then raise exception 'El despacho ya no existe'; end if;
    insert into public.dispatch_audit (dispatch_id, action, device_id) values (v_dispatch, 'toggle_status', v_device.id);

  elsif p_action = 'delete_dispatch' then
    v_dispatch := (p_payload->>'dispatch_id')::uuid;
    delete from public.dispatches where id = v_dispatch;
    if not found then raise exception 'El despacho ya no existe'; end if;

  elsif p_action = 'create_pallet' then
    v_dispatch := (p_payload->>'dispatch_id')::uuid;
    perform 1 from public.dispatches where id = v_dispatch for update;
    if not found then raise exception 'El despacho ya no existe'; end if;
    select coalesce(max(position), 0) + 1 into v_position from public.pallets where dispatch_id = v_dispatch;
    insert into public.pallets (dispatch_id, name, position, created_by, updated_by)
    values (v_dispatch, 'Pallet ' || v_position, v_position, v_device.id, v_device.id) returning id into v_pallet;
    update public.dispatches set updated_at = now(), updated_by = v_device.id where id = v_dispatch;
    insert into public.dispatch_audit (dispatch_id, pallet_id, action, device_id)
    values (v_dispatch, v_pallet, 'create_pallet', v_device.id);

  elsif p_action = 'rename_pallet' then
    v_pallet := (p_payload->>'pallet_id')::uuid;
    v_name := btrim(p_payload->>'name');
    if length(v_name) not between 1 and 80 then raise exception 'Nombre de pallet inválido'; end if;
    update public.pallets set name = v_name, updated_at = now(), updated_by = v_device.id
    where id = v_pallet returning dispatch_id into v_dispatch;
    if not found then raise exception 'El pallet ya no existe'; end if;
    update public.dispatches set updated_at = now(), updated_by = v_device.id where id = v_dispatch;
    insert into public.dispatch_audit (dispatch_id, pallet_id, action, device_id, details)
    values (v_dispatch, v_pallet, 'rename_pallet', v_device.id, jsonb_build_object('name', v_name));

  elsif p_action = 'delete_pallet' then
    v_pallet := (p_payload->>'pallet_id')::uuid;
    select dispatch_id into v_dispatch from public.pallets where id = v_pallet;
    if not found then raise exception 'El pallet ya no existe'; end if;
    delete from public.pallets where id = v_pallet;
    update public.dispatches set updated_at = now(), updated_by = v_device.id where id = v_dispatch;
    insert into public.dispatch_audit (dispatch_id, pallet_id, action, device_id)
    values (v_dispatch, v_pallet, 'delete_pallet', v_device.id);

  elsif p_action = 'add_scan' then
    v_pallet := (p_payload->>'pallet_id')::uuid;
    v_code := upper(btrim(p_payload->>'code'));
    if length(v_code) not between 1 and 160 then raise exception 'Código inválido'; end if;
    select d.id, d.retailer into v_dispatch, v_retailer
    from public.pallets p join public.dispatches d on d.id = p.dispatch_id
    where p.id = v_pallet for update of d;
    if not found then raise exception 'El pallet ya no existe'; end if;
    v_duplicates_allowed := v_retailer in ('Falabella', 'Meli Enviame Starken', 'Getway', 'Bestway');
    if not v_duplicates_allowed and exists (
      select 1 from public.scans s join public.pallets p on p.id = s.pallet_id
      where p.dispatch_id = v_dispatch and s.code = v_code
    ) then raise exception 'Código duplicado en este despacho'; end if;
    insert into public.scans (pallet_id, code, created_by, updated_by)
    values (v_pallet, v_code, v_device.id, v_device.id) returning id into v_scan;
    update public.pallets set updated_at = now(), updated_by = v_device.id where id = v_pallet;
    update public.dispatches set updated_at = now(), updated_by = v_device.id where id = v_dispatch;
    insert into public.dispatch_audit (dispatch_id, pallet_id, scan_id, action, device_id, details)
    values (v_dispatch, v_pallet, v_scan, 'add_scan', v_device.id, jsonb_build_object('code', v_code));

  elsif p_action = 'edit_scan' then
    v_scan := (p_payload->>'scan_id')::uuid;
    v_code := upper(btrim(p_payload->>'code'));
    if length(v_code) not between 1 and 160 then raise exception 'Código inválido'; end if;
    select d.id, d.retailer, p.id, s.code into v_dispatch, v_retailer, v_pallet, v_old_code
    from public.scans s join public.pallets p on p.id = s.pallet_id join public.dispatches d on d.id = p.dispatch_id
    where s.id = v_scan for update of d, s;
    if not found then raise exception 'El código ya no existe'; end if;
    v_duplicates_allowed := v_retailer in ('Falabella', 'Meli Enviame Starken', 'Getway', 'Bestway');
    if not v_duplicates_allowed and exists (
      select 1 from public.scans other join public.pallets op on op.id = other.pallet_id
      where op.dispatch_id = v_dispatch and other.code = v_code and other.id <> v_scan
    ) then raise exception 'Código duplicado en este despacho'; end if;
    update public.scans set code = v_code, updated_at = now(), updated_by = v_device.id where id = v_scan;
    update public.pallets set updated_at = now(), updated_by = v_device.id where id = v_pallet;
    update public.dispatches set updated_at = now(), updated_by = v_device.id where id = v_dispatch;
    insert into public.dispatch_audit (dispatch_id, pallet_id, scan_id, action, device_id, details)
    values (v_dispatch, v_pallet, v_scan, 'edit_scan', v_device.id, jsonb_build_object('from', v_old_code, 'to', v_code));

  elsif p_action = 'delete_scan' then
    v_scan := (p_payload->>'scan_id')::uuid;
    select d.id, p.id, s.code into v_dispatch, v_pallet, v_old_code
    from public.scans s join public.pallets p on p.id = s.pallet_id join public.dispatches d on d.id = p.dispatch_id
    where s.id = v_scan for update of d;
    if not found then raise exception 'El código ya no existe'; end if;
    delete from public.scans where id = v_scan;
    update public.pallets set updated_at = now(), updated_by = v_device.id where id = v_pallet;
    update public.dispatches set updated_at = now(), updated_by = v_device.id where id = v_dispatch;
    insert into public.dispatch_audit (dispatch_id, pallet_id, scan_id, action, device_id, details)
    values (v_dispatch, v_pallet, v_scan, 'delete_scan', v_device.id, jsonb_build_object('code', v_old_code));

  else
    raise exception 'Operación inválida';
  end if;
end;
$$;

revoke all on function public.claim_app_device(text) from public, anon;
revoke all on function public.current_app_device() from public, anon;
revoke all on function public.shared_dispatch_snapshot() from public, anon;
revoke all on function public.mutate_dispatch(text, jsonb) from public, anon;
grant execute on function public.claim_app_device(text) to authenticated;
grant execute on function public.current_app_device() to authenticated;
grant execute on function public.shared_dispatch_snapshot() to authenticated;
grant execute on function public.mutate_dispatch(text, jsonb) to authenticated;

alter publication supabase_realtime add table public.dispatches;
