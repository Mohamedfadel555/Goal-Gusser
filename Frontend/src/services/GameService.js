/**
 * @module GameService
 * @description Core game logic service.
 *
 * Uses:
 *  • Strategy Pattern (RatingStrategy) for score calculation
 *  • Observer Pattern (GameEventBus)   for decoupled event emission
 *  • Repository Pattern (UserRepository) for persisting rating changes
 *
 * This service contains zero UI code — fully testable in isolation.
 *
 * SOLID Principles:
 *  S — Single Responsibility: only game logic
 *  O — Open/Closed: new difficulty → new strategy, no service change
 *  L — Liskov: any strategy is substitutable
 *  D — Dependency Inversion: depends on abstractions
 */

import { MAX_WRONG } from '../data/players';
import { getRatingStrategy } from '../patterns/RatingStrategy';
import GameEventBus, { GAME_EVENTS } from '../patterns/GameEventBus';
import UserRepository from '../patterns/UserRepository';

const GameService = {
  /**
   * Processes a letter guess. Returns the updated game state.
   * Emits game events via GameEventBus.
   * @param {GameState} gameState
   * @param {User}      currentUser
   * @param {string}    letter
   * @returns {{ gameState: GameState, user: User }}
   */
  processGuess(gameState, currentUser, letter) {
    // Guard: ignore duplicate or finished guesses
    if (gameState.status !== 'playing') return { gameState, user: currentUser };
    if (gameState.guessed.includes(letter) || gameState.wrong.includes(letter)) {
      return { gameState, user: currentUser };
    }

    const isCorrect = gameState.word.includes(letter);

    const newGuessed = isCorrect ? [...gameState.guessed, letter] : gameState.guessed;
    const newWrong   = isCorrect ? gameState.wrong : [...gameState.wrong, letter];

    // Emit letter event
    GameEventBus.emit(
      isCorrect ? GAME_EVENTS.LETTER_CORRECT : GAME_EVENTS.LETTER_WRONG,
      { letter, gameState }
    );

    // Check terminal states
    const wordLetters = Array.from(new Set(gameState.word.replace(/ /g, '').split('')));
    const isWon  = isCorrect && wordLetters.every(l => newGuessed.includes(l));
    const isLost = !isCorrect && newWrong.length >= MAX_WRONG;

    if (isWon) {
      return this._handleWin({ ...gameState, guessed: newGuessed, wrong: newWrong }, currentUser);
    }

    if (isLost) {
      return this._handleLoss({ ...gameState, guessed: newGuessed, wrong: newWrong }, currentUser);
    }

    return {
      gameState: { ...gameState, guessed: newGuessed, wrong: newWrong },
      user: currentUser,
    };
  },

  // ─── Private helpers ──────────────────────────────────────────────────────

  _handleWin(gameState, currentUser) {
    const strategy  = getRatingStrategy(gameState.difficulty);
    const delta     = strategy.calculateWin(gameState.wrong.length);
    const newRating = currentUser.rating + delta;

    const updatedUser = {
      ...currentUser,
      rating: newRating,
      wins:   currentUser.wins + 1,
      games:  currentUser.games + 1,
      streak: currentUser.streak + 1,
    };

    UserRepository.update(updatedUser);

    GameEventBus.emit(GAME_EVENTS.GAME_WON, {
      player: gameState.player,
      ratingDelta: delta,
      newRating,
      streak: updatedUser.streak,
    });

    GameEventBus.emit(GAME_EVENTS.RATING_CHANGED, {
      oldRating: currentUser.rating,
      newRating,
      delta,
    });

    if (updatedUser.streak > 1) {
      GameEventBus.emit(GAME_EVENTS.STREAK_UPDATED, { streak: updatedUser.streak });
    }

    return {
      gameState: { ...gameState, status: 'won', ratingDelta: delta },
      user: updatedUser,
    };
  },

  _handleLoss(gameState, currentUser) {
    const strategy  = getRatingStrategy(gameState.difficulty);
    const newRating = strategy.calculateLoss(currentUser.rating);
    const delta     = newRating - currentUser.rating;

    const updatedUser = {
      ...currentUser,
      rating: newRating,
      losses: currentUser.losses + 1,
      games:  currentUser.games + 1,
      streak: 0,
    };

    UserRepository.update(updatedUser);

    GameEventBus.emit(GAME_EVENTS.GAME_LOST, {
      player: gameState.player,
      ratingDelta: delta,
      newRating,
    });

    GameEventBus.emit(GAME_EVENTS.RATING_CHANGED, {
      oldRating: currentUser.rating,
      newRating,
      delta,
    });

    return {
      gameState: { ...gameState, status: 'lost', ratingDelta: delta },
      user: updatedUser,
    };
  },
};

export default GameService;
