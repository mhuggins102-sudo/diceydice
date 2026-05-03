import { describe, it, expect } from 'vitest';
import { computePyramidLayout } from '../src/game/pyramid';

describe('pyramid layout', () => {
  it('produces 15 cards across 5 rows', () => {
    const layout = computePyramidLayout({
      viewportWidth: 400,
      viewportHeight: 800,
      pyramidTop: 20,
      pyramidHeight: 600,
    });
    expect(layout.cards).toHaveLength(15);
    const counts = [0, 0, 0, 0, 0];
    for (const c of layout.cards) counts[c.row]!++;
    expect(counts).toEqual([5, 4, 3, 2, 1]);
  });

  it('bottom row spans ~95% of viewport width', () => {
    const layout = computePyramidLayout({
      viewportWidth: 400,
      viewportHeight: 800,
      pyramidTop: 20,
      pyramidHeight: 600,
    });
    const bottom = layout.cards.filter((c) => c.row === 0);
    const left = Math.min(...bottom.map((c) => c.x));
    const right = Math.max(...bottom.map((c) => c.x + c.width));
    const span = right - left;
    expect(span).toBeGreaterThan(370);
    expect(span).toBeLessThanOrEqual(380.0001);
  });

  it('bottom row is horizontally centered', () => {
    const w = 400;
    const layout = computePyramidLayout({
      viewportWidth: w,
      viewportHeight: 800,
      pyramidTop: 20,
      pyramidHeight: 600,
    });
    const bottom = layout.cards.filter((c) => c.row === 0);
    const left = Math.min(...bottom.map((c) => c.x));
    const right = Math.max(...bottom.map((c) => c.x + c.width));
    const center = (left + right) / 2;
    expect(center).toBeCloseTo(w / 2, 1);
  });

  it('apex is centered horizontally', () => {
    const w = 400;
    const layout = computePyramidLayout({
      viewportWidth: w,
      viewportHeight: 800,
      pyramidTop: 20,
      pyramidHeight: 600,
    });
    const apex = layout.cards.find((c) => c.row === 4)!;
    expect(apex.x + apex.width / 2).toBeCloseTo(w / 2, 1);
  });

  it('apex is at the top of the pyramid (lowest y)', () => {
    const layout = computePyramidLayout({
      viewportWidth: 400,
      viewportHeight: 800,
      pyramidTop: 20,
      pyramidHeight: 600,
    });
    const ys = [0, 1, 2, 3, 4].map(
      (r) => layout.cards.find((c) => c.row === r)!.y
    );
    // Row 4 (apex) at top has smallest y; row 0 (bottom) has largest.
    expect(ys[4]).toBeLessThan(ys[3]!);
    expect(ys[3]).toBeLessThan(ys[2]!);
    expect(ys[0]).toBeGreaterThan(ys[1]!);
  });

  it('scales down when pyramidHeight is small', () => {
    const big = computePyramidLayout({
      viewportWidth: 400,
      viewportHeight: 800,
      pyramidTop: 0,
      pyramidHeight: 9999,
    });
    const small = computePyramidLayout({
      viewportWidth: 400,
      viewportHeight: 800,
      pyramidTop: 0,
      pyramidHeight: 200,
    });
    expect(small.cardHeight).toBeLessThan(big.cardHeight);
  });
});
