/**
 * @file UserRepository.test.js
 * @description Unit tests for UserRepository — data access layer.
 *
 * Tests that the repository correctly abstracts localStorage
 * and provides a clean data-access interface.
 */

import UserRepository from '../patterns/UserRepository';

const mockUser = {
  id: 'u-test-1',
  username: 'TestPlayer',
  email: 'test@goal.com',
  password: 'secret123',
  rating: 1300,
  wins: 5,
  losses: 2,
  games: 7,
  streak: 3,
  avatarColor: '#00d4ff',
};

beforeEach(() => {
  localStorage.clear();
});

describe('UserRepository', () => {

  describe('save() & findAll()', () => {
    test('saves a user and retrieves it in findAll', () => {
      UserRepository.save(mockUser);
      const all = UserRepository.findAll();
      expect(all).toHaveLength(1);
      expect(all[0].username).toBe('TestPlayer');
    });

    test('saves multiple users', () => {
      UserRepository.save({ ...mockUser, id: 'u1', username: 'Alpha' });
      UserRepository.save({ ...mockUser, id: 'u2', username: 'Beta' });
      expect(UserRepository.findAll()).toHaveLength(2);
    });

    test('returns empty array when nothing saved', () => {
      expect(UserRepository.findAll()).toEqual([]);
    });
  });

  describe('findById()', () => {
    test('finds a user by id', () => {
      UserRepository.save(mockUser);
      const found = UserRepository.findById('u-test-1');
      expect(found).toBeDefined();
      expect(found.id).toBe('u-test-1');
    });

    test('returns undefined for unknown id', () => {
      expect(UserRepository.findById('ghost')).toBeUndefined();
    });
  });

  describe('findByUsername()', () => {
    test('finds a user by username (case insensitive)', () => {
      UserRepository.save(mockUser);
      expect(UserRepository.findByUsername('testplayer')).toBeDefined();
      expect(UserRepository.findByUsername('TESTPLAYER')).toBeDefined();
    });

    test('returns undefined for unknown username', () => {
      expect(UserRepository.findByUsername('nobody')).toBeUndefined();
    });
  });

  describe('update()', () => {
    test('updates an existing user', () => {
      UserRepository.save(mockUser);
      UserRepository.update({ ...mockUser, rating: 1500, wins: 10 });
      const updated = UserRepository.findById('u-test-1');
      expect(updated.rating).toBe(1500);
      expect(updated.wins).toBe(10);
    });

    test('does not create a duplicate on update', () => {
      UserRepository.save(mockUser);
      UserRepository.update({ ...mockUser, rating: 1500 });
      expect(UserRepository.findAll()).toHaveLength(1);
    });
  });

  describe('deleteById()', () => {
    test('removes a user from storage', () => {
      UserRepository.save(mockUser);
      UserRepository.deleteById('u-test-1');
      expect(UserRepository.findAll()).toHaveLength(0);
    });

    test('does nothing for unknown id', () => {
      UserRepository.save(mockUser);
      UserRepository.deleteById('nonexistent');
      expect(UserRepository.findAll()).toHaveLength(1);
    });
  });

  describe('leaderboard()', () => {
    test('returns users sorted by rating descending', () => {
      UserRepository.save({ ...mockUser, id: 'u1', username: 'Low',  rating: 800  });
      UserRepository.save({ ...mockUser, id: 'u2', username: 'High', rating: 2500 });
      UserRepository.save({ ...mockUser, id: 'u3', username: 'Mid',  rating: 1500 });

      const board = UserRepository.leaderboard();
      expect(board[0].rating).toBe(2500);
      expect(board[1].rating).toBe(1500);
      expect(board[2].rating).toBe(800);
    });
  });
});
