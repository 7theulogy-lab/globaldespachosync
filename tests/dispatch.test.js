import test from 'node:test';
import assert from 'node:assert/strict';
import { dispatchProgress, findScanOccurrences, parseExpected } from '../src/utils/dispatch.js';
import { dispatchClipboardText } from '../src/utils/excel.js';

const make = (counts, expectedBultos = 3, status = 'pending') => ({
  expectedBultos,
  status,
  pallets: counts.map((count, palletIndex) => ({
    id: `p${palletIndex}`,
    name: `Pallet ${palletIndex + 1}`,
    scans: Array.from({ length: count }, (_, scanIndex) => ({ id: `${palletIndex}-${scanIndex}`, code: `C${palletIndex}${scanIndex}` }))
  }))
});

test('calcula progreso usando todos los pallets', () => {
  assert.deepEqual(dispatchProgress(make([1, 2])), { total: 3, status: 'pending', extra: 0 });
  assert.deepEqual(dispatchProgress(make([2, 3])), { total: 5, status: 'pending', extra: 2 });
  assert.equal(dispatchProgress(make([1], 3)).status, 'preparing');
  assert.equal(dispatchProgress(make([0], 3, 'dispatched')).status, 'dispatched');
});

test('acepta total vacío o entero positivo', () => {
  assert.equal(parseExpected(''), null);
  assert.equal(parseExpected(' 12 '), 12);
  for (const value of ['0', '-1', '1.5', '1e3', '12x']) assert.throws(() => parseExpected(value));
});

test('busca códigos y cuenta coincidencias por pallet', () => {
  const dispatch = make([0]);
  dispatch.pallets = [
    { id: 'a', name: 'Pallet A', scans: [{ code: 'ABC123' }, { code: 'ABC123' }] },
    { id: 'b', name: 'Pallet B', scans: [{ code: 'abc123' }] }
  ];
  assert.deepEqual(findScanOccurrences(dispatch, 'ABC123'), {
    totalOccurrences: 3,
    totalPallets: 2,
    pallets: [{ id: 'a', name: 'Pallet A', count: 2 }, { id: 'b', name: 'Pallet B', count: 1 }]
  });
});

test('copiar para Excel conserva una línea vacía entre pallets', () => {
  const dispatch = {
    pallets: [
      { scans: [{ code: 'A1' }, { code: 'A2' }] },
      { scans: [] },
      { scans: [{ code: 'B1' }, { code: 'B2' }] }
    ]
  };
  assert.equal(dispatchClipboardText(dispatch), 'A1\nA2\n\nB1\nB2');
});
