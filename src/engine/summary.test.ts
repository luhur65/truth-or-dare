import { describe, expect, it } from 'vitest';
import { awards, ranking } from './summary';
import type { Player } from './types';

const p = (name: string, truths: number, dares: number, skipped = 0): Player => ({
  id: name, name, color: 1, truths, dares, skipped,
});

describe('summary', () => {
  it('ranking berdasarkan total kartu, seri dipecah oleh lewati paling sedikit', () => {
    const r = ranking([p('A', 1, 1, 2), p('B', 3, 0), p('C', 1, 1, 0)]);
    expect(r.map((x) => x.name)).toEqual(['B', 'C', 'A']);
  });

  it('gelar hanya untuk pemenang jelas', () => {
    const a = awards([p('A', 1, 3), p('B', 2, 3, 1), p('C', 0, 0)]);
    expect(a).toEqual([
      { title: 'Paling Jujur', player: expect.objectContaining({ name: 'B' }) },
      { title: 'Raja Lewati', player: expect.objectContaining({ name: 'B' }) },
    ]);
    expect(awards([p('A', 0, 0), p('B', 0, 0)])).toEqual([]);
  });
});
