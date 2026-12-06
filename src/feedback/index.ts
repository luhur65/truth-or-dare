import { canVibrate, hapticsOn, soundOn } from '../store/settings';
import { sounds } from './sound';

export type Cue = keyof typeof sounds;

const VIBRATION: Record<Cue, number | number[]> = {
  tick: 6,
  truth: [20, 40, 30],
  dare: [30, 30, 50],
  done: 25,
  skip: [10, 30, 10],
  finish: [40, 60, 40, 60, 90],
};

/** Mainkan suara dan/atau getar sesuai setelan pengguna. Tidak pernah melempar error. */
export function cue(name: Cue) {
  try {
    if (soundOn.value) sounds[name]();
    // Browser memblokir getar sebelum pengguna pernah menyentuh halaman; cek dulu agar konsol bersih.
    const activated = navigator.userActivation?.hasBeenActive ?? true;
    if (hapticsOn.value && canVibrate && activated) navigator.vibrate(VIBRATION[name]);
  } catch {
    /* audio/getar gagal tidak boleh mengganggu game */
  }
}
