/**
 * PRNG mulberry32: kecil, cepat, dan deterministik.
 * State-nya cukup satu angka 32-bit sehingga bisa disimpan di GameState,
 * dan semua perangkat dalam satu room online akan mendapat hasil acak yang sama.
 */
export function next(seed: number): [value: number, seed: number] {
  const s = (seed + 0x6d2b79f5) | 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, s];
}

/** Bilangan bulat acak 0 <= n < max. */
export function int(seed: number, max: number): [value: number, seed: number] {
  const [v, s] = next(seed);
  return [Math.floor(v * max), s];
}

/** Kocok Fisher–Yates tanpa mengubah array asli. */
export function shuffle<T>(items: readonly T[], seed: number): [result: T[], seed: number] {
  const out = items.slice();
  let s = seed;
  for (let i = out.length - 1; i > 0; i--) {
    let j: number;
    [j, s] = int(s, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return [out, s];
}

/** Seed awal dari waktu + Math.random; hanya dipakai di luar reducer. */
export function randomSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) | 0;
}
