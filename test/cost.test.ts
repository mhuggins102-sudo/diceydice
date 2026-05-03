import { describe, it, expect } from 'vitest';
import { canAfford } from '../src/game/cost';
import type { Die, DieColor, DieFaces, CardCost } from '../src/types';

let dieIdCounter = 0;
function die(value: number, color: DieColor = 'white', faces: DieFaces = 6): Die {
  return { id: `d${++dieIdCounter}`, color, faces, value };
}

describe('cost.canAfford', () => {
  describe('sumMin', () => {
    const cost: CardCost = { kind: 'sumMin', min: 12 };

    it('passes when sum ≥ min', () => {
      expect(canAfford(cost, [die(6), die(6)])).toBe(true);
      expect(canAfford(cost, [die(4), die(4), die(5)])).toBe(true);
    });

    it('fails when sum < min', () => {
      expect(canAfford(cost, [die(3), die(3), die(5)])).toBe(false);
    });

    it('fails when any die is unrolled', () => {
      const d = die(0);
      d.value = null;
      expect(canAfford(cost, [d, die(6), die(6)])).toBe(false);
    });
  });

  describe('sumExact', () => {
    const cost: CardCost = { kind: 'sumExact', total: 10 };

    it('passes when sum equals total', () => {
      expect(canAfford(cost, [die(4), die(6)])).toBe(true);
      expect(canAfford(cost, [die(2), die(3), die(5)])).toBe(true);
    });

    it('fails when sum is over or under', () => {
      expect(canAfford(cost, [die(5), die(6)])).toBe(false);
      expect(canAfford(cost, [die(4), die(5)])).toBe(false);
    });
  });

  describe('sumMinWithColor', () => {
    const cost: CardCost = {
      kind: 'sumMinWithColor',
      min: 10,
      color: 'red',
      count: 1,
    };

    it('passes when sum and color requirement met', () => {
      expect(canAfford(cost, [die(4, 'red'), die(6, 'white')])).toBe(true);
    });

    it('fails when missing color', () => {
      expect(canAfford(cost, [die(5, 'white'), die(6, 'white')])).toBe(false);
    });

    it('fails when sum too low even with color', () => {
      expect(canAfford(cost, [die(2, 'red'), die(3, 'white')])).toBe(false);
    });

    it('count = 2 requires two of that color', () => {
      const c2: CardCost = { kind: 'sumMinWithColor', min: 8, color: 'blue', count: 2 };
      expect(canAfford(c2, [die(4, 'blue'), die(4, 'blue')])).toBe(true);
      expect(canAfford(c2, [die(4, 'blue'), die(4, 'white')])).toBe(false);
    });
  });

  describe('set patterns', () => {
    it('threeOfAKind passes only with 3+ same value', () => {
      const cost: CardCost = { kind: 'set', pattern: 'threeOfAKind' };
      expect(canAfford(cost, [die(4), die(4), die(4)])).toBe(true);
      expect(canAfford(cost, [die(4), die(4), die(5)])).toBe(false);
    });

    it('threeOfAKind subset matches when 4+ dice placed', () => {
      const cost: CardCost = { kind: 'set', pattern: 'threeOfAKind' };
      expect(canAfford(cost, [die(2), die(4), die(4), die(4)])).toBe(true);
    });

    it('threeColors passes with 3 distinct colors', () => {
      const cost: CardCost = { kind: 'set', pattern: 'threeColors' };
      expect(
        canAfford(cost, [die(1, 'red'), die(2, 'white'), die(3, 'blue')])
      ).toBe(true);
      expect(
        canAfford(cost, [die(1, 'red'), die(2, 'white'), die(3, 'white')])
      ).toBe(false);
    });

    it('pair passes with 2+ same value', () => {
      const cost: CardCost = { kind: 'set', pattern: 'pair' };
      expect(canAfford(cost, [die(3), die(3)])).toBe(true);
      expect(canAfford(cost, [die(3), die(4)])).toBe(false);
    });

    it('run3 passes for any 3 consecutive values', () => {
      const cost: CardCost = { kind: 'set', pattern: 'run3' };
      expect(canAfford(cost, [die(2), die(3), die(4)])).toBe(true);
      expect(canAfford(cost, [die(1), die(3), die(4), die(5)])).toBe(true);
      expect(canAfford(cost, [die(2), die(2), die(4)])).toBe(false);
    });
  });

  it('empty dice never satisfies any cost', () => {
    expect(canAfford({ kind: 'sumMin', min: 1 }, [])).toBe(false);
    expect(canAfford({ kind: 'set', pattern: 'pair' }, [])).toBe(false);
  });
});
