import { describe, it, expect } from 'vitest';
import {
  newGame,
  reduce,
  defaultStartingBag,
  HAND_SIZE,
} from '../src/game/reducer';
import { ROW_WIDTHS } from '../src/types';
import type {
  CardTemplate,
  CardCost,
  Die,
  GameState,
} from '../src/types';

function tpl(id: string, cost: CardCost, rewards: CardTemplate['rewards'] = []): CardTemplate {
  return { id, cost, rewards };
}

function makePools(): CardTemplate[][] {
  const pools: CardTemplate[][] = [];
  // Bottom row (5 cards needed) — cheap sumMin costs, mostly +1 white reward.
  pools.push(
    Array.from({ length: 6 }, (_, i) =>
      tpl(`r0_${i}`, { kind: 'sumMin', min: 5 }, [
        { kind: 'addDie', die: { color: 'white', faces: 6 } },
      ])
    )
  );
  // Row 1 (4)
  pools.push(
    Array.from({ length: 5 }, (_, i) =>
      tpl(`r1_${i}`, { kind: 'sumMin', min: 8 }, [
        { kind: 'addDie', die: { color: 'red', faces: 6 } },
      ])
    )
  );
  // Row 2 (3)
  pools.push(
    Array.from({ length: 4 }, (_, i) =>
      tpl(`r2_${i}`, { kind: 'sumMin', min: 10 }, [
        { kind: 'token', token: 'reroll' },
      ])
    )
  );
  // Row 3 (2)
  pools.push(
    Array.from({ length: 3 }, (_, i) =>
      tpl(`r3_${i}`, { kind: 'sumMin', min: 12 }, [])
    )
  );
  // Row 4 (1) — apex
  pools.push([
    tpl(`apex`, { kind: 'sumMin', min: 1 }, []),
    tpl(`apex2`, { kind: 'sumMin', min: 1 }, []),
  ]);
  return pools;
}

function startingState(seed = 1): GameState {
  return newGame({ seed, cardPools: makePools(), startingBag: defaultStartingBag() });
}

function setHand(state: GameState, dice: Die[]): GameState {
  return { ...state, hand: dice };
}

describe('reducer.newGame', () => {
  it('builds 15-card pyramid with correct row widths', () => {
    const s = startingState();
    const counts = [0, 0, 0, 0, 0];
    for (const c of s.pyramid) counts[c.row]++;
    expect(counts).toEqual([...ROW_WIDTHS]);
    expect(s.pyramid).toHaveLength(15);
  });

  it('starts in Drawing phase with 8 dice in bag', () => {
    const s = startingState();
    expect(s.phase).toBe('Drawing');
    expect(s.bag).toHaveLength(8);
    expect(s.bag.filter((d) => d.color === 'white')).toHaveLength(6);
    expect(s.bag.filter((d) => d.color === 'red')).toHaveLength(1);
    expect(s.bag.filter((d) => d.color === 'blue')).toHaveLength(1);
  });

  it('is deterministic for the same seed', () => {
    const a = startingState(42);
    const b = startingState(42);
    expect(a.pyramid.map((c) => c.id)).toEqual(b.pyramid.map((c) => c.id));
  });
});

describe('reducer turn flow', () => {
  it('startTurn draws HAND_SIZE dice and sets perksRemaining from colors drawn', () => {
    const s0 = startingState();
    const s1 = reduce(s0, { type: 'startTurn' });
    expect(s1.hand).toHaveLength(HAND_SIZE);
    expect(s1.bag).toHaveLength(8 - HAND_SIZE);
    expect(s1.phase).toBe('Rolling');
    const reds = s1.hand.filter((d) => d.color === 'red').length;
    const blues = s1.hand.filter((d) => d.color === 'blue').length;
    expect(s1.perksRemaining.adjust).toBe(reds);
    expect(s1.perksRemaining.reroll).toBe(blues);
  });

  it('roll fills die values', () => {
    const s0 = startingState();
    const s1 = reduce(s0, { type: 'startTurn' });
    expect(s1.hand.every((d) => d.value === null)).toBe(true);
    const s2 = reduce(s1, { type: 'roll' });
    expect(s2.hand.every((d) => d.value != null && d.value >= 1 && d.value <= 6)).toBe(true);
    expect(s2.phase).toBe('AdjustingPerks');
  });

  it('place and unplace move dice between hand and a card', () => {
    let s = startingState();
    s = reduce(s, { type: 'startTurn' });
    s = reduce(s, { type: 'roll' });
    const die = s.hand[0]!;
    const card = s.pyramid.find((c) => c.row === 0)!;
    s = reduce(s, { type: 'placeDie', dieId: die.id, cardId: card.id });
    expect(s.hand.find((d) => d.id === die.id)).toBeUndefined();
    const cardAfter = s.pyramid.find((c) => c.id === card.id)!;
    expect(cardAfter.placedDice.map((d) => d.id)).toContain(die.id);
    expect(s.phase).toBe('Placing');

    s = reduce(s, { type: 'unplaceDie', dieId: die.id });
    expect(s.hand.find((d) => d.id === die.id)).toBeDefined();
    const cardAfter2 = s.pyramid.find((c) => c.id === card.id)!;
    expect(cardAfter2.placedDice).toHaveLength(0);
  });

  it('finishPlacing only transitions when hand is empty', () => {
    let s = startingState();
    s = reduce(s, { type: 'startTurn' });
    s = reduce(s, { type: 'roll' });
    s = { ...s, phase: 'Placing' };
    const partial = reduce(s, { type: 'finishPlacing' });
    expect(partial.phase).toBe('Placing'); // hand still has dice

    // Force hand empty manually for test
    const empty = { ...s, hand: [] };
    const done = reduce(empty, { type: 'finishPlacing' });
    expect(done.phase).toBe('Resolving');
  });
});

describe('reducer perks (red ±1 / blue reroll)', () => {
  it('±1 respects clamps (no +1 on 6, no -1 on 1)', () => {
    let s = startingState();
    const die: Die = { id: 'tD', color: 'red', faces: 6, value: 6 };
    s = { ...s, hand: [die], perksRemaining: { adjust: 1, reroll: 0 }, phase: 'AdjustingPerks' };
    const blocked = reduce(s, { type: 'adjustDie', dieId: 'tD', delta: 1 });
    expect(blocked.hand[0]!.value).toBe(6);
    expect(blocked.perksRemaining.adjust).toBe(1);

    const allowed = reduce(s, { type: 'adjustDie', dieId: 'tD', delta: -1 });
    expect(allowed.hand[0]!.value).toBe(5);
    expect(allowed.perksRemaining.adjust).toBe(0);
  });

  it('-1 blocked on a 1; +1 allowed', () => {
    let s = startingState();
    const die: Die = { id: 'tD', color: 'red', faces: 6, value: 1 };
    s = { ...s, hand: [die], perksRemaining: { adjust: 1, reroll: 0 }, phase: 'AdjustingPerks' };
    const blocked = reduce(s, { type: 'adjustDie', dieId: 'tD', delta: -1 });
    expect(blocked.hand[0]!.value).toBe(1);
    const allowed = reduce(s, { type: 'adjustDie', dieId: 'tD', delta: 1 });
    expect(allowed.hand[0]!.value).toBe(2);
  });

  it('reroll consumes a blue perk', () => {
    let s = startingState();
    const die: Die = { id: 'b1', color: 'blue', faces: 6, value: 3 };
    s = { ...s, hand: [die], perksRemaining: { adjust: 0, reroll: 1 }, phase: 'AdjustingPerks' };
    const after = reduce(s, { type: 'rerollDie', dieId: 'b1' });
    expect(after.perksRemaining.reroll).toBe(0);
    expect(after.hand[0]!.value).toBeGreaterThanOrEqual(1);
    expect(after.hand[0]!.value).toBeLessThanOrEqual(6);
  });
});

describe('reducer acquireCard', () => {
  it('locks lowest die and returns the rest to the bag', () => {
    let s = startingState();
    const card = s.pyramid.find((c) => c.row === 0 && c.col === 0)!;
    const placed: Die[] = [
      { id: 'p1', color: 'white', faces: 6, value: 6 },
      { id: 'p2', color: 'white', faces: 6, value: 4 },
    ];
    s = {
      ...s,
      pyramid: s.pyramid.map((c) =>
        c.id === card.id ? { ...c, placedDice: placed } : c
      ),
      phase: 'Resolving',
      bag: [],
    };
    s = reduce(s, { type: 'acquireCard', cardId: card.id });
    const after = s.pyramid.find((c) => c.id === card.id)!;
    expect(after.acquired).toBe(true);
    expect(after.placedDice.map((d) => d.id)).toEqual(['p2']); // lowest stays
    expect(s.bag.find((d) => d.id === 'p1')).toBeDefined();
    expect(s.bag.find((d) => d.id === 'p2')).toBeUndefined();
    // Returned die has value reset
    expect(s.bag.find((d) => d.id === 'p1')!.value).toBeNull();
    expect(s.lastAcquired).toEqual({ row: 0, col: 0 });
  });

  it('requires a tiebreaker when multiple dice tie for lowest', () => {
    let s = startingState();
    const card = s.pyramid.find((c) => c.row === 0)!;
    const placed: Die[] = [
      { id: 'p1', color: 'white', faces: 6, value: 3 },
      { id: 'p2', color: 'red', faces: 6, value: 3 },
      { id: 'p3', color: 'white', faces: 6, value: 6 },
    ];
    s = {
      ...s,
      pyramid: s.pyramid.map((c) =>
        c.id === card.id ? { ...c, placedDice: placed } : c
      ),
      phase: 'Resolving',
    };
    const noBreaker = reduce(s, { type: 'acquireCard', cardId: card.id });
    expect(noBreaker.pyramid.find((c) => c.id === card.id)!.acquired).toBe(false);

    const withBreaker = reduce(s, {
      type: 'acquireCard',
      cardId: card.id,
      tieBreakerDieId: 'p2',
    });
    const after = withBreaker.pyramid.find((c) => c.id === card.id)!;
    expect(after.acquired).toBe(true);
    expect(after.placedDice[0]!.id).toBe('p2');
  });

  it('rejects acquire when adjacency rule fails', () => {
    let s = startingState();
    // First acquire must be bottom row; pick a non-bottom card.
    const nonBottom = s.pyramid.find((c) => c.row === 1)!;
    s = {
      ...s,
      pyramid: s.pyramid.map((c) =>
        c.id === nonBottom.id
          ? {
              ...c,
              placedDice: [{ id: 'p1', color: 'white', faces: 6, value: 6 }],
            }
          : c
      ),
      phase: 'Resolving',
    };
    const after = reduce(s, { type: 'acquireCard', cardId: nonBottom.id });
    expect(after.pyramid.find((c) => c.id === nonBottom.id)!.acquired).toBe(false);
  });

  it('apex acquire transitions to Win', () => {
    let s = startingState();
    const apex = s.pyramid.find((c) => c.row === 4)!;
    s = {
      ...s,
      pyramid: s.pyramid.map((c) =>
        c.id === apex.id
          ? {
              ...c,
              placedDice: [{ id: 'a1', color: 'white', faces: 6, value: 6 }],
            }
          : c
      ),
      phase: 'Resolving',
      lastAcquired: { row: 3, col: apex.col },
    };
    const after = reduce(s, { type: 'acquireCard', cardId: apex.id });
    expect(after.phase).toBe('Win');
  });

  it('applies rewards: addDie reward grows the bag', () => {
    let s = startingState();
    const card = s.pyramid.find((c) => c.row === 0 && c.col === 0)!;
    // Force a known reward
    s = {
      ...s,
      pyramid: s.pyramid.map((c) =>
        c.id === card.id
          ? {
              ...c,
              rewards: [{ kind: 'addDie', die: { color: 'red', faces: 6 } }],
              placedDice: [
                { id: 'p1', color: 'white', faces: 6, value: 5 },
              ],
            }
          : c
      ),
      bag: [],
      phase: 'Resolving',
    };
    const after = reduce(s, { type: 'acquireCard', cardId: card.id });
    expect(after.bag.length).toBe(1);
    expect(after.bag.find((d) => d.color === 'red')).toBeDefined();
  });
});

describe('reducer endTurn / Loss', () => {
  it('endTurn → Drawing when bag still has dice', () => {
    const s = { ...startingState(), phase: 'Resolving' as const };
    const after = reduce(s, { type: 'endTurn' });
    expect(after.phase).toBe('Drawing');
  });

  it('endTurn → Loss when bag is empty', () => {
    let s = startingState();
    s = { ...s, bag: [], phase: 'Resolving' };
    const after = reduce(s, { type: 'endTurn' });
    expect(after.phase).toBe('Loss');
  });

  it('rejects illegal actions per phase', () => {
    const s = { ...startingState(), phase: 'Drawing' as const };
    const after = reduce(s, { type: 'placeDie', dieId: 'x', cardId: 'y' });
    expect(after).toBe(s); // no-op
  });
});

describe('reducer unplaceDie locked after first acquire', () => {
  it('cannot unplace once a card has been acquired this turn', () => {
    let s = startingState();
    s = setHand(s, [
      { id: 'h1', color: 'white', faces: 6, value: 6 },
      { id: 'h2', color: 'white', faces: 6, value: 6 },
      { id: 'h3', color: 'white', faces: 6, value: 4 },
    ]);
    const c0 = s.pyramid.find((c) => c.row === 0 && c.col === 0)!;
    const c1 = s.pyramid.find((c) => c.row === 0 && c.col === 1)!;
    s = { ...s, phase: 'Placing' };
    s = reduce(s, { type: 'placeDie', dieId: 'h1', cardId: c0.id });
    s = reduce(s, { type: 'placeDie', dieId: 'h2', cardId: c0.id });
    s = reduce(s, { type: 'placeDie', dieId: 'h3', cardId: c1.id });
    s = reduce(s, { type: 'finishPlacing' });
    s = reduce(s, { type: 'acquireCard', cardId: c0.id, tieBreakerDieId: 'h1' });
    expect(s.acquiredThisTurn).toBe(1);
    // unplacing only valid in Placing phase, but acquired-this-turn lock is also enforced.
    s = { ...s, phase: 'Placing' };
    const tryUnplace = reduce(s, { type: 'unplaceDie', dieId: 'h3' });
    expect(tryUnplace).toBe(s); // blocked
  });
});
