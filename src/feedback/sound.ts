/**
 * Efek suara disintesis dengan Web Audio API: tidak ada file audio yang perlu diunduh,
 * jadi ukuran aplikasi tetap kecil dan suara tetap jalan saat offline.
 */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  // Browser menunda audio sampai ada interaksi pengguna; semua cue dipanggil dari klik, jadi resume aman.
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

interface Tone {
  freq: number;
  to?: number;
  at?: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
}

function play(tones: Tone[]) {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  for (const { freq, to, at = 0, dur, type = 'sine', gain = 0.12 } of tones) {
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    const t0 = now + at;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
}

export const sounds = {
  tick: () => play([{ freq: 1400, dur: 0.03, type: 'square', gain: 0.03 }]),
  truth: () =>
    play([
      { freq: 523, dur: 0.18, gain: 0.1 },
      { freq: 784, at: 0.09, dur: 0.3, gain: 0.1 },
    ]),
  dare: () =>
    play([
      { freq: 180, to: 520, dur: 0.18, type: 'sawtooth', gain: 0.05 },
      { freq: 660, at: 0.16, dur: 0.22, type: 'triangle', gain: 0.12 },
    ]),
  done: () =>
    play([
      { freq: 880, dur: 0.15, type: 'triangle', gain: 0.1 },
      { freq: 1320, at: 0.08, dur: 0.3, type: 'triangle', gain: 0.08 },
    ]),
  skip: () => play([{ freq: 330, to: 200, dur: 0.22, type: 'triangle', gain: 0.1 }]),
  finish: () =>
    play(
      [523, 659, 784, 1047].map((freq, i) => ({ freq, at: i * 0.11, dur: i === 3 ? 0.5 : 0.16, type: 'triangle' as const, gain: 0.1 })),
    ),
};
