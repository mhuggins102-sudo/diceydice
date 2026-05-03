import { describe, it, expect } from 'vitest';
import {
  rowWidth,
  isValidPos,
  gridIndex,
  fromIndex,
  neighbors,
  isAdjacentToLastAcquired,
  isAcquirable,
} from '../src/game/adjacency';
import type { Card, GameState, Die } from '../src/types';
import { TOTAL_SLOTS } from '../src/types';

function makeCard(
  row: 0 | 1 | 2 | 3 | 4,
  col: number,
  opts: Partial<Card> = {}
): Card {
  return {
    id: `r${row}c${col}`,
    row,
    col,
    cost: { kind: 'sumMin', min: 1 },
    rewards: [],
    placedDice: [],
    acquired: false,
    ...opts,
  };
}

function makeState(over: Partial<GameState> = {}): GameState {
  return {
    bag: [],
    hand: [],
    pyramid: [],
    lastAcquired: null,
    acquiredThisTurn: 0,
    tokens: { reroll: 0, convertColor: 0 },
    perksRemaining: { adjust: 0, reroll: 0 },
    phase: 'Resolving',
    rngState: 1,
    seed: 1,
    ...over,
  };
}

describe('adjacency', () => {
  it('rowWidth returns 5/4/3/2/1', () => {
    expect(rowWidth(0)).toBe(5);
    expect(rowWidth(1)).toBe(4);
    expect(rowWidth(2)).toBe(3);
    expect(rowWidth(3)).toBe(2);
    expect(rowWidth(4)).toBe(1);
    expect(rowWidth(5)).toBe(0);
    expect(rowWidth(-1)).toBe(0);
  });

  it('isValidPos checks bounds', () => {
    expect(isValidPos({ row: 0, col: 0 })).toBe(true);
    expect(isValidPos({ row: 0, col: 4 })).toBe(true);
    expect(isValidPos({ row: 0, col: 5 })).toBe(false);
    expect(isValidPos({ row: 4, col: 0 })).toBe(true);
    expect(isValidPos({ row: 4, col: 1 })).toBe(false);
    expect(isValidPos({ row: 5, col: 0 })).toBe(false);
  });

  it('gridIndex / fromIndex are inverses', () => {
    for (let i = 0; i < TOTAL_SLOTS; i++) {
      const pos = fromIndex(i);
      expect(gridIndex(pos)).toBe(i);
    }
  });

  it('total slots is 15', () => {
    expect(TOTAL_SLOTS).toBe(15);
  });

  describe('neighbors', () => {
    it('bottom-row middle card has 4 neighbors', () => {
      const ns = neighbors({ row: 0, col: 2 });
      expect(ns).toContainEqual({ row: 0, col: 1 });
      expect(ns).toContainEqual({ row: 0, col: 3 });
      expect(ns).toContainEqual({ row: 1, col: 1 });
      expect(ns).toContainEqual({ row: 1, col: 2 });
      expect(ns).toHaveLength(4);
    });

    it('bottom-row left edge has 2 neighbors', () => {
      const ns = neighbors({ row: 0, col: 0 });
      expect(ns).toContainEqual({ row: 0, col: 1 });
      expect(ns).toContainEqual({ row: 1, col: 0 });
      expect(ns).toHaveLength(2);
    });

    it('bottom-row right edge has 2 neighbors', () => {
      const ns = neighbors({ row: 0, col: 4 });
      expect(ns).toContainEqual({ row: 0, col: 3 });
      // (1, 4) doesn't exist; (1, 3) is the above neighbor
      expect(ns).toContainEqual({ row: 1, col: 3 });
      expect(ns).toHaveLength(2);
    });

    it('apex has no above neighbors', () => {
      const ns = neighbors({ row: 4, col: 0 });
      expect(ns).toEqual([]);
    });

    it('row 3 left card has 2 neighbors (right + above-right)', () => {
      const ns = neighbors({ row: 3, col: 0 });
      expect(ns).toContainEqual({ row: 3, col: 1 });
      expect(ns).toContainEqual({ row: 4, col: 0 });
      expect(ns).toHaveLength(2);
    });
  });

  describe('isAdjacentToLastAcquired', () => {
    it('first acquire: only bottom row qualifies', () => {
      expect(isAdjacentToLastAcquired(makeCard(0, 2), null)).toBe(true);
      expect(isAdjacentToLastAcquired(makeCard(1, 0), null)).toBe(false);
      expect(isAdjacentToLastAcquired(makeCard(4, 0), null)).toBe(false);
    });

    it('subsequent: same-row left/right adjacent', () => {
      const last = { row: 0, col: 2 };
      expect(isAdjacentToLastAcquired(makeCard(0, 1), last)).toBe(true);
      expect(isAdjacentToLastAcquired(makeCard(0, 3), last)).toBe(true);
      expect(isAdjacentToLastAcquired(makeCard(0, 0), last)).toBe(false);
    });

    it('subsequent: above neighbors adjacent', () => {
      const last = { row: 0, col: 2 };
      expect(isAdjacentToLastAcquired(makeCard(1, 1), last)).toBe(true);
      expect(isAdjacentToLastAcquired(makeCard(1, 2), last)).toBe(true);
      expect(isAdjacentToLastAcquired(makeCard(1, 0), last)).toBe(false);
      expect(isAdjacentToLastAcquired(makeCard(1, 3), last)).toBe(false);
    });

    it('cards below last-acquired are not adjacent', () => {
      const last = { row: 1, col: 1 };
      expect(isAdjacentToLastAcquired(makeCard(0, 1), last)).toBe(false);
      expect(isAdjacentToLastAcquired(makeCard(0, 2), last)).toBe(false);
    });
  });

  describe('isAcquirable', () => {
    const die = (v: number): Die => ({ id: `d${v}`, color: 'white', faces: 6, value: v });

    it('requires both affordability and adjacency', () => {
      const card = makeCard(0, 0, {
        cost: { kind: 'sumMin', min: 10 },
        placedDice: [die(6), die(6)],
      });
      expect(isAcquirable(card, makeState())).toBe(true);
    });

    it('returns false if not affordable', () => {
      const card = makeCard(0, 0, {
        cost: { kind: 'sumMin', min: 10 },
        placedDice: [die(2)],
      });
      expect(isAcquirable(card, makeState())).toBe(false);
    });

    it('returns false if not adjacent (non-bottom card on first acquire)', () => {
      const card = makeCard(1, 1, {
        cost: { kind: 'sumMin', min: 1 },
        placedDice: [die(6)],
      });
      expect(isAcquirable(card, makeState())).toBe(false);
    });

    it('returns false if already acquired', () => {
      const card = makeCard(0, 0, {
        cost: { kind: 'sumMin', min: 1 },
        placedDice: [die(6)],
        acquired: true,
      });
      expect(isAcquirable(card, makeState())).toBe(false);
    });
  });
});
