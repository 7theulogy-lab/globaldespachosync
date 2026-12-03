const SOUND_FILES = { success: '/sounds/success.mp3', error: '/sounds/failed.mp3' };

export function playSound(type) {
  if (typeof Audio === 'undefined') return;
  const audio = new Audio(SOUND_FILES[type]);
  audio.play().catch(() => {});
}
