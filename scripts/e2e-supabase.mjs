import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const localEnv = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map(line => {
      const separator = line.indexOf('=');
      return [line.slice(0, separator), line.slice(separator + 1)];
    })
);

const codes = {
  pda1: process.env.TEST_PDA1_CODE,
  pda2: process.env.TEST_PDA2_CODE,
  controller: process.env.TEST_CONTROLLER_CODE
};

assert.ok(codes.pda1 && codes.pda2 && codes.controller, 'Faltan los códigos de prueba en variables TEST_*_CODE.');

function cloudClient() {
  return createClient(localEnv.VITE_SUPABASE_URL, localEnv.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

async function login(client, code, expectedLabel) {
  const { error: authError } = await client.auth.signInAnonymously();
  if (authError) throw authError;
  const { data, error } = await client.rpc('claim_app_device', { p_code: code });
  if (error) throw error;
  assert.equal(data.label, expectedLabel);
  return data;
}

async function mutate(client, action, payload) {
  const { error } = await client.rpc('mutate_dispatch', { p_action: action, p_payload: payload });
  if (error) throw error;
}

async function snapshot(client) {
  const { data, error } = await client.rpc('shared_dispatch_snapshot');
  if (error) throw error;
  return data.dispatches;
}

const pda1 = cloudClient();
const pda2 = cloudClient();
const controller = cloudClient();
const token = `PRUEBA E2E ${Date.now()}`;
let dispatchId;
let channel;

try {
  await login(pda1, codes.pda1, 'PDA 1');
  await login(pda2, codes.pda2, 'PDA 2');
  await login(controller, codes.controller, 'Controlador');

  let resolveRealtime;
  let rejectRealtime;
  const realtimeInsert = new Promise((resolve, reject) => {
    resolveRealtime = resolve;
    rejectRealtime = reject;
  });
  const realtimeTimer = setTimeout(() => rejectRealtime(new Error('No llegó el evento Realtime.')), 12000);
  channel = controller
    .channel(`e2e-${Date.now()}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dispatches' }, payload => {
      if (payload.new.retailer === token) resolveRealtime(payload.new);
    });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Realtime no logró suscribirse.')), 12000);
    channel.subscribe(status => {
      if (status === 'SUBSCRIBED') {
        clearTimeout(timer);
        resolve();
      }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        clearTimeout(timer);
        reject(new Error(`Realtime respondió ${status}.`));
      }
    });
  });
  // En un proyecto recién activado, la conexión de replicación puede tardar un
  // instante adicional aunque el canal ya haya informado SUBSCRIBED.
  await new Promise(resolve => setTimeout(resolve, 2000));

  await mutate(pda1, 'create_dispatch', {
    retailer: token,
    expected_bultos: 2,
    dispatch_date: new Date().toISOString().slice(0, 10)
  });
  let dispatch = (await snapshot(pda1)).find(item => item.retailer === token);
  assert.ok(dispatch);
  dispatchId = dispatch.id;
  const realtimeRow = await realtimeInsert;
  clearTimeout(realtimeTimer);
  assert.equal(realtimeRow.id, dispatchId);

  await mutate(pda1, 'create_pallet', { dispatch_id: dispatchId });
  dispatch = (await snapshot(pda1)).find(item => item.id === dispatchId);
  assert.ok(dispatch);
  const palletId = dispatch.pallets[0].id;

  await mutate(pda1, 'add_scan', { pallet_id: palletId, code: 'PRUEBA-PDA1-001' });
  dispatch = (await snapshot(controller)).find(item => item.id === dispatchId);
  assert.equal(dispatch.pallets[0].scans[0].code, 'PRUEBA-PDA1-001');
  assert.equal(dispatch.updatedBy, 'PDA 1');

  const controllerAdd = await controller.rpc('mutate_dispatch', {
    p_action: 'add_scan',
    p_payload: { pallet_id: palletId, code: 'NO-DEBE-GUARDARSE' }
  });
  assert.ok(controllerAdd.error, 'El Controlador no debe poder agregar códigos.');

  let scanId = dispatch.pallets[0].scans[0].id;
  await mutate(pda2, 'edit_scan', { scan_id: scanId, code: 'PRUEBA-PDA2-002' });
  dispatch = (await snapshot(controller)).find(item => item.id === dispatchId);
  assert.equal(dispatch.pallets[0].scans[0].code, 'PRUEBA-PDA2-002');
  assert.equal(dispatch.updatedBy, 'PDA 2');
  assert.ok(dispatch.activity.some(item => item.action === 'edit_scan' && item.device === 'PDA 2'));

  scanId = dispatch.pallets[0].scans[0].id;
  await mutate(controller, 'edit_scan', { scan_id: scanId, code: 'PRUEBA-CONTROLADOR-003' });
  await mutate(controller, 'edit_dispatch', {
    dispatch_id: dispatchId,
    retailer: token,
    expected_bultos: 3,
    dispatch_date: '2026-12-02'
  });
  dispatch = (await snapshot(controller)).find(item => item.id === dispatchId);
  assert.equal(dispatch.pallets[0].scans[0].code, 'PRUEBA-CONTROLADOR-003');
  assert.equal(dispatch.dispatchDate, '2026-12-02');
  assert.equal(dispatch.updatedBy, 'Controlador');
  assert.ok(dispatch.activity.some(item => item.action === 'edit_dispatch' && item.device === 'Controlador'));

  console.log(JSON.stringify({
    anonymousLogin: true,
    realtime: true,
    sharedBetweenPdas: true,
    controllerRead: true,
    controllerEdit: true,
    controllerAddBlocked: true,
    auditTrail: true
  }));
} finally {
  if (dispatchId) {
    await pda1.rpc('mutate_dispatch', { p_action: 'delete_dispatch', p_payload: { dispatch_id: dispatchId } });
  }
  if (channel) await controller.removeChannel(channel);
  await Promise.allSettled([pda1.auth.signOut(), pda2.auth.signOut(), controller.auth.signOut()]);
  pda1.realtime.disconnect();
  pda2.realtime.disconnect();
  controller.realtime.disconnect();
}
