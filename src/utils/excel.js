export function dispatchClipboardText(dispatch) {
  return dispatch.pallets
    .filter(pallet => pallet.scans.length > 0)
    .map(pallet => pallet.scans.map(scan => scan.code).join('\n'))
    .join('\n\n');
}

export async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  textarea.remove();
}
