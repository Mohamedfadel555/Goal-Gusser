/**
 * @file AuthService.test.js
 * @description Unit tests for AuthService — authentication logic.
 *
 * Tests:
 *  1. Login: valid credentials, wrong password, unknown user
 *  2. Register: success, duplicate username, short password, missing fields
 *  3. Result object shape (success/data/error)
 */

import AuthService from '../services/AuthService';
import UserRepository from '../patterns/UserRepository';

// ─── Reset storage before each test ──────────────────────────────────────────
beforeEach(() => {
  localStorage.clear();
});

// ─── Helpers ──────────────────────────────────────────────────────────────────
function registerUser(username = 'testuser', password = 'password123') {
  return AuthService.register(username, 'test@email.com', password);
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('AuthService — register()', () => {
  test('successfully registers a new user', () => {
    const result = registerUser();
    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
    expect(result.data.username).toBe('testuser');
    expect(result.error).toBeNull();
  });

  test('new user starts with rating 1200', () => {
    const result = registerUser();
    expect(result.data.rating).toBe(1200);
  });

  test('new user starts with 0 wins, losses, games, streak', () => {
    const { data } = registerUser();
    expect(data.wins).toBe(0);
    expect(data.losses).toBe(0);
    expect(data.games).toBe(0);
    expect(data.streak).toBe(0);
  });

  test('new user is persisted in the repository', () => {
    registerUser('persistedUser');
    const found = UserRepository.findByUsername('persistedUser');
    expect(found).toBeDefined();
    expect(found.username).toBe('persistedUser');
  });

  test('fails when username is already taken', () => {
    registerUser('dupeUser');
    const result = AuthService.register('dupeUser', '', 'password123');
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/already taken/i);
  });

  test('fails when password is shorter than 6 characters', () => {
    const result = AuthService.register('newuser', '', '123');
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/6 characters/i);
  });

  test('fails when username is shorter than 3 characters', () => {
    const result = AuthService.register('ab', '', 'password123');
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/3 characters/i);
  });

  test('fails when username is empty', () => {
    const result = AuthService.register('', '', 'password123');
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/required/i);
  });
});

describe('AuthService — login()', () => {
  beforeEach(() => { registerUser(); });

  test('successfully logs in with correct credentials', () => {
    const result = AuthService.login('testuser', 'password123');
    expect(result.success).toBe(true);
    expect(result.data.username).toBe('testuser');
    expect(result.error).toBeNull();
  });

  test('is case-insensitive for username', () => {
    const result = AuthService.login('TESTUSER', 'password123');
    expect(result.success).toBe(true);
  });

  test('fails with wrong password', () => {
    const result = AuthService.login('testuser', 'wrongpass');
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/invalid/i);
  });

  test('fails with unknown username', () => {
    const result = AuthService.login('nobody', 'password123');
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/invalid/i);
  });

  test('fails when username is empty', () => {
    const result = AuthService.login('', 'password123');
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/required/i);
  });

  test('fails when password is empty', () => {
    const result = AuthService.login('testuser', '');
    expect(result.success).toBe(false);
  });

  test('result always has { success, data, error } shape', () => {
    const fail = AuthService.login('bad', 'bad');
    expect(fail).toHaveProperty('success');
    expect(fail).toHaveProperty('data');
    expect(fail).toHaveProperty('error');
  });
});
