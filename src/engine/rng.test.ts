import { describe, expect, it } from 'vitest';
import { int, next, shuffle } from './rng';

describe('rng', () => {
  it('deterministik untuk seed yang sama', () => {
    expect(next(42)).toEqual(next(42));
    expect(next(42)[0]).not.toEqual(next(43)[0]);
  });

  it('menghasilkan nilai 0 <= v < 1 dan int dalam rentang', () => {
    let s = 7;
    for (let i = 0; i < 1000; i++) {
      let v: number;
      [v, s] = next(s);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      let n: number;
      [n, s] = int(s, 6);
      expect(Number.isInteger(n) && n >= 0 && n < 6).toBe(true);
    }
  });

  it('shuffle adalah permutasi dan tidak mengubah array asli', () => {
    const src = [1, 2, 3, 4, 5, 6, 7, 8];
    const [out] = shuffle(src, 123);
    expect(src).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(out.slice().sort((a, b) => a - b)).toEqual(src);
    expect(out).not.toEqual(src);
  });
});
