/**
 * @module useStore
 * @description Global state management (Zustand).
 * Thin coordinator — all business logic lives in services/patterns.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import AuthService from '../services/AuthService';
import GameService from '../services/GameService';
import UserRepository from '../patterns/UserRepository';
import { UserFactory, GameFactory } from '../patterns/factories';

// ─── Seed the repo on first app load ─────────────────────────────────────────
const SEED_DATA = [
  { id:'u1', username:'FootballKing',     rating:2450, wins:150, losses:30,  games:180, streak:20, avatarColor:'#10b981' },
  { id:'u2', username:'BarcelonFan',      rating:2100, wins:89,  losses:20,  games:109, streak:12, avatarColor:'#ef4444' },
  { id:'u3', username:'TikiTaka',         rating:1950, wins:75,  losses:18,  games:93,  streak:8,  avatarColor:'#8b5cf6' },
  { id:'u4', username:'AlNassr7',         rating:1850, wins:45,  losses:12,  games:57,  streak:5,  avatarColor:'#f59e0b' },
  { id:'u5', username:'GoalMaster',       rating:1650, wins:60,  losses:25,  games:85,  streak:3,  avatarColor:'#00d4ff' },
  { id:'u6', username:'MidnightDribbler', rating:1320, wins:30,  losses:40,  games:70,  streak:0,  avatarColor:'#ec4899' },
  { id:'u7', username:'OffsideTrap',      rating:1100, wins:15,  losses:50,  games:65,  streak:0,  avatarColor:'#64748b' },
  { id:'u8', username:'demo',             rating:1200, wins:0,   losses:0,   games:0,   streak:0,  avatarColor:'#7c3aed', password:'pass1234', email:'demo@goal.com' },
];

function seedIfEmpty() {
  if (UserRepository.findAll().length === 0) {
    SEED_DATA.forEach(d =>
      UserRepository.save(UserFactory.createSeeded({ ...d, password: d.password ?? 'x' }))
    );
  }
}
seedIfEmpty();

// ─── Store ────────────────────────────────────────────────────────────────────
export const useStore = create(
  persist(
    (set, get) => ({
      currentUser: null,
      authError:   '',
      authSuccess: '',
      gameState:   GameFactory.createEmpty(),

      getLeaderboard() { return UserRepository.leaderboard(); },

      // Auth
      login(username, password) {
        const result = AuthService.login(username, password);
        if (!result.success) { set({ authError: result.error, authSuccess: '' }); return false; }
        set({ currentUser: result.data, authError: '', authSuccess: '' });
        return true;
      },

      register(username, email, password) {
        const result = AuthService.register(username, email, password);
        if (!result.success) { set({ authError: result.error, authSuccess: '' }); return false; }
        set({ currentUser: result.data, authError: '', authSuccess: 'Account created! Welcome aboard 🚀' });
        return true;
      },

      logout() { set({ currentUser: null, gameState: GameFactory.createEmpty() }); },
      clearAuthMessages() { set({ authError: '', authSuccess: '' }); },

      // Game
      startNewGame() {
        const { currentUser } = get();
        if (!currentUser) return;
        const freshUser = UserRepository.findById(currentUser.id) ?? currentUser;
        set({ currentUser: freshUser, gameState: GameFactory.createForRating(freshUser.rating) });
      },

      guessLetter(letter) {
        const { gameState, currentUser } = get();
        if (!currentUser) return;
        const { gameState: nextGame, user: nextUser } = GameService.processGuess(gameState, currentUser, letter);
        set({ gameState: nextGame, currentUser: nextUser });
      },

      dismissOverlay() {
        set(s => ({ gameState: { ...s.gameState, status: 'idle' } }));
      },
    }),
    {
      name: 'gg-session',
      partialize: state => ({ currentUser: state.currentUser }),
    }
  )
);
