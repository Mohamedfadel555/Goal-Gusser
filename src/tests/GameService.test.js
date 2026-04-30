/**
 * @file GameService.test.js
 * @description Unit tests for GameService — core game logic.
 *
 * Tests:
 *  1. processGuess: correct letter, wrong letter, duplicates
 *  2. Win detection when all letters are guessed
 *  3. Loss detection when MAX_WRONG is reached
 *  4. Rating changes applied correctly via Strategy
 *  5. GameEventBus events emitted properly (Observer pattern)
 */

import GameService from '../services/GameService';
import GameEventBus, { GAME_EVENTS } from '../patterns/GameEventBus';
import { MAX_WRONG } from '../data/players';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeGame(overrides = {}) {
  return {
    word:       'MESSI',
    guessed:    [],
    wrong:      [],
    hints:      [],
    difficulty: 'easy',
    status:     'playing',
    player:     { name: 'MESSI', nationality: '🇦🇷', position: 'Forward', hints: [] },
    ratingDelta: 0,
    ...overrides,
  };
}

function makeUser(overrides = {}) {
  return {
    id:       'test-user-1',
    username: 'tester',
    rating:   1200,
    wins:     0,
    losses:   0,
    games:    0,
    streak:   0,
    ...overrides,
  };
}

// ─── Setup ────────────────────────────────────────────────────────────────────
beforeEach(() => {
  localStorage.clear();
  GameEventBus.clearAll();
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('GameService — processGuess()', () => {

  describe('correct letter', () => {
    test('adds the letter to guessed array', () => {
      const { gameState } = GameService.processGuess(makeGame(), makeUser(), 'M');
      expect(gameState.guessed).toContain('M');
    });

    test('does NOT add the letter to wrong array', () => {
      const { gameState } = GameService.processGuess(makeGame(), makeUser(), 'M');
      expect(gameState.wrong).not.toContain('M');
    });

    test('game status stays playing when not finished', () => {
      const { gameState } = GameService.processGuess(makeGame(), makeUser(), 'M');
      expect(gameState.status).toBe('playing');
    });

    test('emits LETTER_CORRECT event', () => {
      const handler = jest.fn();
      GameEventBus.on(GAME_EVENTS.LETTER_CORRECT, handler);
      GameService.processGuess(makeGame(), makeUser(), 'M');
      expect(handler).toHaveBeenCalledTimes(1);
    });
  });

  describe('wrong letter', () => {
    test('adds letter to wrong array', () => {
      const { gameState } = GameService.processGuess(makeGame(), makeUser(), 'Z');
      expect(gameState.wrong).toContain('Z');
    });

    test('does NOT add letter to guessed array', () => {
      const { gameState } = GameService.processGuess(makeGame(), makeUser(), 'Z');
      expect(gameState.guessed).not.toContain('Z');
    });

    test('emits LETTER_WRONG event', () => {
      const handler = jest.fn();
      GameEventBus.on(GAME_EVENTS.LETTER_WRONG, handler);
      GameService.processGuess(makeGame(), makeUser(), 'Z');
      expect(handler).toHaveBeenCalledTimes(1);
    });
  });

  describe('duplicate guess — guard clause', () => {
    test('ignores a letter already in guessed', () => {
      const game = makeGame({ guessed: ['M'] });
      const { gameState } = GameService.processGuess(game, makeUser(), 'M');
      expect(gameState.guessed.filter(l => l === 'M').length).toBe(1);
    });

    test('ignores a letter already in wrong', () => {
      const game = makeGame({ wrong: ['Z'] });
      const { gameState } = GameService.processGuess(game, makeUser(), 'Z');
      expect(gameState.wrong.filter(l => l === 'Z').length).toBe(1);
    });
  });

  describe('win condition — word: MESSI', () => {
    // M, E, S, I already guessed — guess S again gets ignored, need last unique letter
    // Word letters: M E S I → 4 unique letters
    test('status becomes won when all unique letters are guessed', () => {
      const game = makeGame({ guessed: ['M', 'E', 'S'] }); // missing I
      const { gameState } = GameService.processGuess(game, makeUser(), 'I');
      expect(gameState.status).toBe('won');
    });

    test('user rating increases on win', () => {
      const game = makeGame({ guessed: ['M', 'E', 'S'] });
      const { user } = GameService.processGuess(game, makeUser(), 'I');
      expect(user.rating).toBeGreaterThan(1200);
    });

    test('user wins counter increments', () => {
      const game = makeGame({ guessed: ['M', 'E', 'S'] });
      const { user } = GameService.processGuess(game, makeUser(), 'I');
      expect(user.wins).toBe(1);
    });

    test('user games counter increments on win', () => {
      const game = makeGame({ guessed: ['M', 'E', 'S'] });
      const { user } = GameService.processGuess(game, makeUser(), 'I');
      expect(user.games).toBe(1);
    });

    test('streak increases on win', () => {
      const game = makeGame({ guessed: ['M', 'E', 'S'] });
      const { user } = GameService.processGuess(game, makeUser({ streak: 3 }), 'I');
      expect(user.streak).toBe(4);
    });

    test('emits GAME_WON event', () => {
      const handler = jest.fn();
      GameEventBus.on(GAME_EVENTS.GAME_WON, handler);
      const game = makeGame({ guessed: ['M', 'E', 'S'] });
      GameService.processGuess(game, makeUser(), 'I');
      expect(handler).toHaveBeenCalledTimes(1);
    });

    test('ratingDelta is positive on win', () => {
      const game = makeGame({ guessed: ['M', 'E', 'S'] });
      const { gameState } = GameService.processGuess(game, makeUser(), 'I');
      expect(gameState.ratingDelta).toBeGreaterThan(0);
    });
  });

  describe('loss condition', () => {
    test('status becomes lost when wrong guesses reach MAX_WRONG', () => {
      const wrong = ['A', 'B', 'C', 'D', 'F', 'G']; // 6 wrong
      const game  = makeGame({ wrong });
      const { gameState } = GameService.processGuess(game, makeUser(), 'Z'); // 7th wrong
      expect(gameState.status).toBe('lost');
    });

    test('user losses counter increments', () => {
      // MESSI unique letters: M,E,S,I — use letters not in word
      const wrong = ['A', 'B', 'C', 'D', 'F', 'G']; // 6 wrong, none in MESSI
      const game  = makeGame({ wrong });
      const { user } = GameService.processGuess(game, makeUser(), 'Z'); // 7th wrong
      expect(user.losses).toBe(1);
    });

    test('streak resets to 0 on loss', () => {
      const wrong = ['A', 'B', 'C', 'D', 'F', 'G'];
      const game  = makeGame({ wrong });
      const { user } = GameService.processGuess(game, makeUser({ streak: 5 }), 'Z');
      expect(user.streak).toBe(0);
    });

    test('user rating decreases on loss', () => {
      const wrong = ['A', 'B', 'C', 'D', 'F', 'G'];
      const game  = makeGame({ wrong });
      const { user } = GameService.processGuess(game, makeUser(), 'Z');
      expect(user.rating).toBeLessThan(1200);
    });

    test('emits GAME_LOST event', () => {
      const handler = jest.fn();
      GameEventBus.on(GAME_EVENTS.GAME_LOST, handler);
      const wrong = ['A', 'B', 'C', 'D', 'F', 'G'];
      const game  = makeGame({ wrong });
      GameService.processGuess(game, makeUser(), 'Z');
      expect(handler).toHaveBeenCalledTimes(1);
    });

    test('ratingDelta is negative on loss', () => {
      const wrong = ['A', 'B', 'C', 'D', 'F', 'G'];
      const game  = makeGame({ wrong });
      const { gameState } = GameService.processGuess(game, makeUser(), 'Z');
      expect(gameState.ratingDelta).toBeLessThan(0);
    });
  });

  describe('non-playing guard', () => {
    test('ignores guess when game is already won', () => {
      const game = makeGame({ status: 'won' });
      const { gameState } = GameService.processGuess(game, makeUser(), 'M');
      expect(gameState.status).toBe('won');
      expect(gameState.guessed).toHaveLength(0);
    });

    test('ignores guess when game is lost', () => {
      const game = makeGame({ status: 'lost' });
      const { gameState } = GameService.processGuess(game, makeUser(), 'M');
      expect(gameState.status).toBe('lost');
    });
  });
});
