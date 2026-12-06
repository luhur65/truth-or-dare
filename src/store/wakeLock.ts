import { effect } from '@preact/signals';
import { inProgress, view } from './game';

/**
 * Jaga layar tetap menyala selama game berjalan (HP dioper-oper, jangan sampai layar mati).
 * Memakai Screen Wake Lock API; diam-diam dilewati jika browser tidak mendukung.
 */
let sentinel: WakeLockSentinel | null = null;

const wanted = () => view.value === 'game' && inProgress.value && document.visibilityState === 'visible';

async function sync() {
  if (!('wakeLock' in navigator)) return;
  try {
    if (wanted() && !sentinel) {
      sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => (sentinel = null));
    } else if (!wanted() && sentinel) {
      await sentinel.release();
      sentinel = null;
    }
  } catch {
    /* ditolak (misalnya mode hemat baterai): abaikan */
  }
}

export function keepScreenOn() {
  effect(() => {
    void view.value;
    void inProgress.value;
    void sync();
  });
  // Wake lock otomatis lepas saat tab disembunyikan; minta lagi saat kembali.
  document.addEventListener('visibilitychange', () => void sync());
}
