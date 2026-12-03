export function parseExpected(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const count = Number(text);
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(count) || count < 1) {
    throw new Error('El total debe ser un número entero mayor que cero, o quedar vacío.');
  }
  return count;
}

export function dispatchProgress(dispatch) {
  const total = dispatch.pallets.reduce((sum, pallet) => sum + pallet.scans.length, 0);
  const expected = dispatch.expectedBultos;
  const hasExpected = Number.isSafeInteger(expected) && expected > 0;
  const status = dispatch.status === 'dispatched'
    ? 'dispatched'
    : hasExpected && total < expected ? 'preparing' : 'pending';
  return { total, status, extra: hasExpected ? Math.max(0, total - expected) : 0 };
}

export function findScanOccurrences(dispatch, query) {
  const normalized = String(query ?? '').trim().toUpperCase();
  if (!normalized) return { totalOccurrences: 0, totalPallets: 0, pallets: [] };
  const pallets = dispatch.pallets.flatMap(pallet => {
    const matches = pallet.scans.filter(scan => scan.code.toUpperCase().includes(normalized));
    return matches.length ? [{ id: pallet.id, name: pallet.name, count: matches.length }] : [];
  });
  return {
    totalOccurrences: pallets.reduce((sum, pallet) => sum + pallet.count, 0),
    totalPallets: pallets.length,
    pallets
  };
}

export function toLocalDateInput(value = new Date()) {
  const date = value instanceof Date ? value : new Date(`${value}T12:00:00`);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDate(value) {
  if (!value) return 'Sin fecha';
  return new Date(`${value}T12:00:00`).toLocaleDateString('es-CL');
}

export function formatDateTime(value) {
  if (!value) return 'Sin actividad';
  return new Date(value).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });
}
