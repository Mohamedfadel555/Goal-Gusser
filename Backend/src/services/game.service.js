// ============================================================
// src/services/game.service.js
// All game-session logic — start, guess, resolve.
// ============================================================

const prisma = require('../config/database');
const { createError } = require('../utils/error');
const { MAX_WRONG } = require('../config/constants');
const {
  buildMaskedWord,
  revealLetter,
  isWordComplete,
  getVisibleHints,
  ratingToDifficulty,
  calcNewRating,
} = require('../utils/game');

// ─── startGame ───────────────────────────────────────────────

/**
 * Start a new game session for the authenticated user.
 * - Resolves any existing PLAYING session as LOST first.
 * - Picks a player matched to the user's rating tier.
 * - Returns the masked word + visible hint count (0 at start).
 */
const startGame = async (userId) => {
  // 1. Load user
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw createError(404, 'User not found');

  // 2. Abandon any open session (don't penalise — player navigated away)
  await prisma.gameSession.updateMany({
    where: { userId, status: 'PLAYING' },
    data: { status: 'LOST', finishedAt: new Date() },
  });

  // 3. Pick difficulty tier for this user
  const difficulty = ratingToDifficulty(user.rating);

  // 4. Pick a random player at that difficulty
  //    Exclude players seen in the last 20 sessions to avoid repeats
  const recentIds = (
    await prisma.gameSession.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      take: 20,
      select: { playerId: true },
    })
  ).map((s) => s.playerId);

  const eligible = await prisma.player.findMany({
    where: {
      difficulty,
      active: true,
      id: { notIn: recentIds },
    },
  });

  // Fall back to any player of that difficulty if we've seen them all
  const pool =
    eligible.length > 0
      ? eligible
      : await prisma.player.findMany({ where: { difficulty, active: true } });

  if (!pool.length) throw createError(503, 'No players available for this difficulty');

  const player = pool[Math.floor(Math.random() * pool.length)];

  // 5. Create session
  const session = await prisma.gameSession.create({
    data: {
      userId,
      playerId: player.id,
      maskedWord: buildMaskedWord(player.name),
      difficulty,
      ratingBefore: user.rating,
    },
  });

  return _formatSession(session, player, 0);
};

// ─── guessLetter ─────────────────────────────────────────────

/**
 * Process a single letter guess.
 * @param {string} userId
 * @param {string} letter  Single A-Z character (validated upstream)
 * @returns {Object}  Updated session state
 */
const guessLetter = async (userId, letter) => {
  const upper = letter.toUpperCase();

  // 1. Find active session
  const session = await _getActiveSession(userId);
  const player = session.player;

  // 2. Guard: letter already guessed
  if (session.guessed.includes(upper) || session.wrong.includes(upper)) {
    throw createError(400, 'Letter already guessed');
  }

  const isCorrect = player.name.toUpperCase().includes(upper);

  let updatedGuessed = [...session.guessed];
  let updatedWrong = [...session.wrong];
  let updatedMasked = session.maskedWord;
  let hintsRevealed = session.hintsRevealed;

  if (isCorrect) {
    updatedGuessed.push(upper);
    updatedMasked = revealLetter(player.name, updatedMasked, upper);
  } else {
    updatedWrong.push(upper);
    hintsRevealed = Math.min(updatedWrong.length, MAX_WRONG); // reveal next hint
  }

  // 3. Check terminal conditions
  const won = isWordComplete(updatedMasked);
  const lost = updatedWrong.length >= MAX_WRONG;
  const status = won ? 'WON' : lost ? 'LOST' : 'PLAYING';

  // 4. Persist updated session
  const updated = await prisma.gameSession.update({
    where: { id: session.id },
    data: {
      guessed: updatedGuessed,
      wrong: updatedWrong,
      maskedWord: updatedMasked,
      hintsRevealed,
      status,
      ...(status !== 'PLAYING' && { finishedAt: new Date() }),
    },
    include: { player: true },
  });

  // 5. If game over, update user stats & rating
  if (status !== 'PLAYING') {
    await _resolveUser(userId, status, session.difficulty, session.ratingBefore, updated);
  }

  return _formatSession(updated, updated.player, hintsRevealed, isCorrect, status);
};

// ─── getActiveSession ─────────────────────────────────────────

/** Return current PLAYING session state (for reconnect / page refresh). */
const getActiveSession = async (userId) => {
  const session = await prisma.gameSession.findFirst({
    where: { userId, status: 'PLAYING' },
    include: { player: true },
    orderBy: { startedAt: 'desc' },
  });

  if (!session) return null;

  const normalised = _normaliseSession(session);
  return _formatSession(normalised, normalised.player, normalised.hintsRevealed);
};

// ─── Private helpers ─────────────────────────────────────────

const _getActiveSession = async (userId) => {
  const session = await prisma.gameSession.findFirst({
    where: { userId, status: 'PLAYING' },
    include: { player: true },
    orderBy: { startedAt: 'desc' },
  });
  if (!session) throw createError(404, 'No active game session. Start a new game.');
  return _normaliseSession(session);
};

const _getActiveSession_OLD = async () => {
  return session;
};

/**
 * Update user rating, win/loss counters, and streak after a session ends.
 */
const _resolveUser = async (userId, outcome, difficulty, ratingBefore, session) => {
  const newRating = calcNewRating(ratingBefore, outcome, difficulty);

  const user = await prisma.user.findUnique({ where: { id: userId } });

  const isWin = outcome === 'WON';
  const newStreak = isWin ? user.streak + 1 : 0;
  const newBestStreak = Math.max(user.bestStreak, newStreak);

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      rating: newRating,
      wins: isWin ? { increment: 1 } : undefined,
      losses: !isWin ? { increment: 1 } : undefined,
      games: { increment: 1 },
      streak: newStreak,
      bestStreak: newBestStreak,
    },
  });

  // Persist rating snapshot on session
  await prisma.gameSession.update({
    where: { id: session.id },
    data: { ratingAfter: newRating },
  });

  return updatedUser;
};

/**
 * Shape the response object sent back to the client.
 * Player name is NEVER sent while status === 'PLAYING' — server is truth.
 */
const _formatSession = (session, player, hintsRevealed, lastGuessCorrect, status) => {
  const currentStatus = status || session.status;
  const revealPlayer = currentStatus !== 'PLAYING';

  return {
    sessionId: session.id,
    status: currentStatus,
    difficulty: session.difficulty,
    maskedWord: session.maskedWord,
    guessed: session.guessed,
    wrong: session.wrong,
    hints: getVisibleHints(player, hintsRevealed),
    wrongCount: session.wrong.length,
    maxWrong: MAX_WRONG,
    lastGuessCorrect: lastGuessCorrect ?? null,
    // Only reveal player on game over
    ...(revealPlayer && {
      player: {
        name: player.name,
        nationality: player.nationality,
        position: player.position,
        club: player.club,
        league: player.league,
        age: player.age,
        jerseyNumber: player.jerseyNumber,
      },
    }),
  };
};

module.exports = { startGame, guessLetter, getActiveSession };

// MySQL returns Json fields as already-parsed objects or strings depending on
// the driver version — this normalises guessed/wrong to plain JS arrays.
const _normaliseSession = (session) => ({
  ...session,
  guessed: Array.isArray(session.guessed)
    ? session.guessed
    : JSON.parse(session.guessed ?? '[]'),
  wrong: Array.isArray(session.wrong)
    ? session.wrong
    : JSON.parse(session.wrong ?? '[]'),
});
