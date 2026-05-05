/**
 * @module factories
 * @description Factory Pattern — centralises object creation.
 * No consumer needs to know the shape of User or GameState objects.
 * Change the structure in one place → all code stays consistent.
 *
 * Design Pattern : Factory (simple factory / static factory methods)
 * SOLID Principle: Open/Closed — extend factories without modifying consumers
 */

import { v4 as uuid } from '../utils/uuid';
import { getDifficultyFromRating } from '../data/tiers';
import { PLAYERS } from '../data/players';

// ─── Avatar colour palette ────────────────────────────────────────────────────
const AVATAR_COLORS = [
  '#7c3aed', '#00d4ff', '#10b981',
  '#ef4444', '#f59e0b', '#ec4899',
];

function randomAvatarColor() {
  return AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
}

// ─── UserFactory ──────────────────────────────────────────────────────────────

export const UserFactory = {
  /**
   * Creates a brand-new player account with default stats.
   * @param {{ username: string, email: string, password: string }} params
   * @returns {User}
   */
  createNew({ username, email, password }) {
    return {
      id: uuid(),
      username,
      email,
      password,
      rating: 1200,
      wins: 0,
      losses: 0,
      games: 0,
      streak: 0,
      avatarColor: randomAvatarColor(),
      createdAt: new Date().toISOString(),
    };
  },

  /**
   * Creates a seeded / demo user (for testing & initial leaderboard).
   * @param {Partial<User>} overrides
   * @returns {User}
   */
  createSeeded(overrides) {
    return {
      id: uuid(),
      username: 'Unknown',
      email: '',
      password: 'x',
      rating: 1200,
      wins: 0,
      losses: 0,
      games: 0,
      streak: 0,
      avatarColor: randomAvatarColor(),
      createdAt: '',
      ...overrides,
    };
  },
};

// ─── GameFactory ──────────────────────────────────────────────────────────────

export const GameFactory = {
  /**
   * Creates a fresh idle game state (no player loaded yet).
   * @returns {GameState}
   */
  createEmpty() {
    return {
      word: '',
      guessed: [],
      wrong: [],
      hints: [],
      difficulty: 'easy',
      status: 'idle',
      player: null,
      ratingDelta: 0,
    };
  },

  /**
   * Creates a new active game state for a given user's rating.
   * Picks a random player from the appropriate difficulty pool.
   * @param {number} userRating
   * @returns {GameState}
   */
  createForRating(userRating) {
    const difficulty = getDifficultyFromRating(userRating);
    const pool = PLAYERS[difficulty];
    const player = pool[Math.floor(Math.random() * pool.length)];

    return {
      word: player.name,
      guessed: [],
      wrong: [],
      hints: player.hints,
      difficulty,
      status: 'playing',
      player,
      ratingDelta: 0,
    };
  },
};
