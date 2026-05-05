/**
 * @file RatingStrategy.test.js
 * @description Unit tests for the Strategy Pattern — rating calculation.
 *
 * Tests that:
 *  1. Each strategy returns correct base win points
 *  2. Speed bonus is applied correctly
 *  3. Loss never drops below MIN_RATING floor
 *  4. Strategies are independently substitutable (Liskov)
 */

import {
  EasyRatingStrategy,
  MediumRatingStrategy,
  HardRatingStrategy,
  LegendRatingStrategy,
  getRatingStrategy,
} from '../patterns/RatingStrategy';
import { MAX_WRONG } from '../data/players';
import { MIN_RATING } from '../data/tiers';

// ─── Helper ───────────────────────────────────────────────────────────────────
function perfectWin() { return 0; } // 0 wrong guesses = max speed bonus

describe('RatingStrategy — Strategy Pattern', () => {

  // ── Easy ──────────────────────────────────────────────────────────────────
  describe('EasyRatingStrategy', () => {
    test('awards base 15 points with no speed bonus when all guesses used', () => {
      const delta = EasyRatingStrategy.calculateWin(MAX_WRONG);
      expect(delta).toBe(15); // 0 saved guesses → no bonus
    });

    test('awards speed bonus for saved guesses', () => {
      const wrongCount = 3; // saved = 7 - 3 = 4 → bonus = 4*3 = 12
      const delta = EasyRatingStrategy.calculateWin(wrongCount);
      expect(delta).toBe(15 + 12);
    });

    test('calculateLoss deducts 5 from rating', () => {
      const newRating = EasyRatingStrategy.calculateLoss(1300);
      expect(newRating).toBe(1295);
    });

    test('calculateLoss never drops below MIN_RATING', () => {
      const newRating = EasyRatingStrategy.calculateLoss(MIN_RATING);
      expect(newRating).toBe(MIN_RATING);
    });
  });

  // ── Medium ────────────────────────────────────────────────────────────────
  describe('MediumRatingStrategy', () => {
    test('base win is 25 points', () => {
      const delta = MediumRatingStrategy.calculateWin(MAX_WRONG);
      expect(delta).toBe(25);
    });

    test('calculates speed bonus correctly', () => {
      const wrongCount = 0; // saved = 7 → bonus = 7*3 = 21
      const delta = MediumRatingStrategy.calculateWin(wrongCount);
      expect(delta).toBe(25 + 21);
    });

    test('loss deducts 10 points', () => {
      const newRating = MediumRatingStrategy.calculateLoss(1500);
      expect(newRating).toBe(1490);
    });
  });

  // ── Hard ──────────────────────────────────────────────────────────────────
  describe('HardRatingStrategy', () => {
    test('base win is 40 points', () => {
      expect(HardRatingStrategy.calculateWin(MAX_WRONG)).toBe(40);
    });

    test('loss deducts 20 points', () => {
      expect(HardRatingStrategy.calculateLoss(1800)).toBe(1780);
    });

    test('floor is respected on heavy loss streak', () => {
      expect(HardRatingStrategy.calculateLoss(MIN_RATING + 5)).toBe(MIN_RATING);
    });
  });

  // ── Legend ────────────────────────────────────────────────────────────────
  describe('LegendRatingStrategy', () => {
    test('base win is 60 points', () => {
      expect(LegendRatingStrategy.calculateWin(MAX_WRONG)).toBe(60);
    });

    test('loss deducts 35 points', () => {
      expect(LegendRatingStrategy.calculateLoss(2700)).toBe(2665);
    });
  });

  // ── Factory function ──────────────────────────────────────────────────────
  describe('getRatingStrategy()', () => {
    test('returns the correct strategy for each difficulty', () => {
      expect(getRatingStrategy('easy').name).toBe('easy');
      expect(getRatingStrategy('medium').name).toBe('medium');
      expect(getRatingStrategy('hard').name).toBe('hard');
      expect(getRatingStrategy('legend').name).toBe('legend');
    });

    test('falls back to easy for unknown difficulty', () => {
      expect(getRatingStrategy('unknown').name).toBe('easy');
    });
  });

  // ── Liskov Substitutability ───────────────────────────────────────────────
  describe('Liskov Substitution — all strategies honour the same interface', () => {
    const strategies = [
      EasyRatingStrategy,
      MediumRatingStrategy,
      HardRatingStrategy,
      LegendRatingStrategy,
    ];

    strategies.forEach(strategy => {
      test(`${strategy.name}: calculateWin returns a positive number`, () => {
        const delta = strategy.calculateWin(2);
        expect(typeof delta).toBe('number');
        expect(delta).toBeGreaterThan(0);
      });

      test(`${strategy.name}: calculateLoss returns a number >= MIN_RATING`, () => {
        const newRating = strategy.calculateLoss(1000);
        expect(typeof newRating).toBe('number');
        expect(newRating).toBeGreaterThanOrEqual(MIN_RATING);
      });
    });
  });
});
