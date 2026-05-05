/**
 * @file factories.test.js
 * @description Unit tests for Factory Pattern and Observer (GameEventBus).
 */

import { UserFactory, GameFactory } from '../patterns/factories';
import GameEventBus, { GAME_EVENTS } from '../patterns/GameEventBus';

// ─── UserFactory ──────────────────────────────────────────────────────────────

describe('UserFactory — Factory Pattern', () => {
  describe('createNew()', () => {
    const params = { username: 'Alice', email: 'alice@test.com', password: 'secret99' };

    test('creates a user with correct username', () => {
      const user = UserFactory.createNew(params);
      expect(user.username).toBe('Alice');
    });

    test('assigns a unique id', () => {
      const u1 = UserFactory.createNew(params);
      const u2 = UserFactory.createNew(params);
      expect(u1.id).not.toBe(u2.id);
    });

    test('sets starting rating to 1200', () => {
      expect(UserFactory.createNew(params).rating).toBe(1200);
    });

    test('initialises all counters to 0', () => {
      const user = UserFactory.createNew(params);
      expect(user.wins).toBe(0);
      expect(user.losses).toBe(0);
      expect(user.games).toBe(0);
      expect(user.streak).toBe(0);
    });

    test('assigns an avatarColor', () => {
      const user = UserFactory.createNew(params);
      expect(user.avatarColor).toBeTruthy();
      expect(user.avatarColor).toMatch(/^#[0-9a-f]{6}$/i);
    });

    test('sets createdAt to a valid ISO date string', () => {
      const user = UserFactory.createNew(params);
      expect(new Date(user.createdAt).toString()).not.toBe('Invalid Date');
    });
  });

  describe('createSeeded()', () => {
    test('merges overrides correctly', () => {
      const seeded = UserFactory.createSeeded({ username: 'Seeded', rating: 2000 });
      expect(seeded.username).toBe('Seeded');
      expect(seeded.rating).toBe(2000);
    });

    test('fills defaults for missing fields', () => {
      const seeded = UserFactory.createSeeded({ username: 'X' });
      expect(seeded.wins).toBe(0);
      expect(seeded.email).toBe('');
    });
  });
});

// ─── GameFactory ──────────────────────────────────────────────────────────────

describe('GameFactory — Factory Pattern', () => {
  describe('createEmpty()', () => {
    test('returns a game with status idle', () => {
      expect(GameFactory.createEmpty().status).toBe('idle');
    });

    test('returns empty arrays for guessed and wrong', () => {
      const game = GameFactory.createEmpty();
      expect(game.guessed).toEqual([]);
      expect(game.wrong).toEqual([]);
    });

    test('player is null for empty game', () => {
      expect(GameFactory.createEmpty().player).toBeNull();
    });
  });

  describe('createForRating()', () => {
    test('returns a game with status playing', () => {
      const game = GameFactory.createForRating(1200);
      expect(game.status).toBe('playing');
    });

    test('word is a non-empty string', () => {
      const game = GameFactory.createForRating(1200);
      expect(typeof game.word).toBe('string');
      expect(game.word.length).toBeGreaterThan(0);
    });

    test('selects easy difficulty for rating < 1400', () => {
      const game = GameFactory.createForRating(1000);
      expect(game.difficulty).toBe('easy');
    });

    test('selects medium difficulty for rating 1400-1699', () => {
      const game = GameFactory.createForRating(1500);
      expect(game.difficulty).toBe('medium');
    });

    test('selects hard difficulty for rating 1700-1999', () => {
      const game = GameFactory.createForRating(1800);
      expect(game.difficulty).toBe('hard');
    });

    test('selects legend difficulty for rating >= 2000', () => {
      const game = GameFactory.createForRating(2500);
      expect(game.difficulty).toBe('legend');
    });

    test('player has hints array', () => {
      const game = GameFactory.createForRating(1200);
      expect(Array.isArray(game.hints)).toBe(true);
      expect(game.hints.length).toBeGreaterThan(0);
    });
  });
});

// ─── GameEventBus ─────────────────────────────────────────────────────────────

describe('GameEventBus — Observer Pattern', () => {
  beforeEach(() => { GameEventBus.clearAll(); });

  test('on() + emit() — handler is called with payload', () => {
    const handler = jest.fn();
    GameEventBus.on(GAME_EVENTS.GAME_WON, handler);
    GameEventBus.emit(GAME_EVENTS.GAME_WON, { score: 100 });
    expect(handler).toHaveBeenCalledWith({ score: 100 });
  });

  test('off() — handler is not called after removal', () => {
    const handler = jest.fn();
    GameEventBus.on(GAME_EVENTS.GAME_WON, handler);
    GameEventBus.off(GAME_EVENTS.GAME_WON, handler);
    GameEventBus.emit(GAME_EVENTS.GAME_WON, {});
    expect(handler).not.toHaveBeenCalled();
  });

  test('multiple subscribers all receive the event', () => {
    const h1 = jest.fn();
    const h2 = jest.fn();
    GameEventBus.on(GAME_EVENTS.GAME_WON, h1);
    GameEventBus.on(GAME_EVENTS.GAME_WON, h2);
    GameEventBus.emit(GAME_EVENTS.GAME_WON, {});
    expect(h1).toHaveBeenCalledTimes(1);
    expect(h2).toHaveBeenCalledTimes(1);
  });

  test('once() — handler fires exactly once', () => {
    const handler = jest.fn();
    GameEventBus.once(GAME_EVENTS.RATING_CHANGED, handler);
    GameEventBus.emit(GAME_EVENTS.RATING_CHANGED, {});
    GameEventBus.emit(GAME_EVENTS.RATING_CHANGED, {});
    expect(handler).toHaveBeenCalledTimes(1);
  });

  test('clear() removes all handlers for an event', () => {
    const handler = jest.fn();
    GameEventBus.on(GAME_EVENTS.GAME_LOST, handler);
    GameEventBus.clear(GAME_EVENTS.GAME_LOST);
    GameEventBus.emit(GAME_EVENTS.GAME_LOST, {});
    expect(handler).not.toHaveBeenCalled();
  });

  test('events are independent — one event does not trigger another', () => {
    const winHandler  = jest.fn();
    const loseHandler = jest.fn();
    GameEventBus.on(GAME_EVENTS.GAME_WON, winHandler);
    GameEventBus.on(GAME_EVENTS.GAME_LOST, loseHandler);
    GameEventBus.emit(GAME_EVENTS.GAME_WON, {});
    expect(loseHandler).not.toHaveBeenCalled();
  });

  test('emitting with no subscribers does not throw', () => {
    expect(() => GameEventBus.emit('nonexistent:event', {})).not.toThrow();
  });
});
