import { describe, it, expect } from 'vitest';
import { createRng } from '../src/game/rng';

describe('rng', () => {
  it('is deterministic for a fixed seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('produces values in [0, 1)', () => {
    const r = createRng(1);
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('intInRange respects bounds', () => {
    const r = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r.intInRange(2, 9);
      expect(v).toBeGreaterThanOrEqual(2);
      expect(v).toBeLessThanOrEqual(9);
    }
  });

  it('shuffle returns a permutation', () => {
    const r = createRng(13);
    const input = [1, 2, 3, 4, 5, 6, 7];
    const out = r.shuffle(input);
    expect(out.slice().sort()).toEqual(input.slice().sort());
    expect(out).toHaveLength(input.length);
  });

  it('sample returns n unique items', () => {
    const r = createRng(99);
    const input = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const out = r.sample(input, 4);
    expect(out).toHaveLength(4);
    expect(new Set(out).size).toBe(4);
    out.forEach((x) => expect(input).toContain(x));
  });

  it('different seeds give different sequences', () => {
    const a = createRng(1);
    const b = createRng(2);
    const sa = Array.from({ length: 10 }, () => a.next());
    const sb = Array.from({ length: 10 }, () => b.next());
    expect(sa).not.toEqual(sb);
  });

  it('pick selects an element from the array', () => {
    const r = createRng(5);
    const input = [10, 20, 30];
    for (let i = 0; i < 100; i++) {
      expect(input).toContain(r.pick(input));
    }
  });
});
