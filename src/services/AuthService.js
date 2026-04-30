/**
 * @module AuthService
 * @description Authentication service layer.
 *
 * Coordinates between UserRepository (data) and UserFactory (creation).
 * Components call AuthService — they never touch the repository directly.
 *
 * SOLID Principles applied:
 *  S — Single Responsibility: only handles auth logic
 *  D — Dependency Inversion : depends on UserRepository interface, not impl
 */

import UserRepository from '../patterns/UserRepository';
import { UserFactory } from '../patterns/factories';

// ─── Result helpers ───────────────────────────────────────────────────────────

function ok(data) {
  return { success: true, data, error: null };
}

function fail(error) {
  return { success: false, data: null, error };
}

// ─── Service ──────────────────────────────────────────────────────────────────

const AuthService = {
  /**
   * Validates credentials and returns the matching user.
   * @param {string} username
   * @param {string} password
   * @returns {{ success: boolean, data: User|null, error: string|null }}
   */
  login(username, password) {
    if (!username?.trim() || !password) {
      return fail('Username and password are required.');
    }

    const user = UserRepository.findByUsername(username);

    if (!user || user.password !== password) {
      return fail('Invalid username or password.');
    }

    return ok(user);
  },

  /**
   * Validates inputs and creates a new user account.
   * @param {string} username
   * @param {string} email
   * @param {string} password
   * @returns {{ success: boolean, data: User|null, error: string|null }}
   */
  register(username, email, password) {
    const trimmed = username?.trim();

    if (!trimmed) return fail('Username is required.');
    if (trimmed.length < 3) return fail('Username must be at least 3 characters.');
    if (!password || password.length < 6) return fail('Password must be at least 6 characters.');
    if (UserRepository.findByUsername(trimmed)) return fail('Username already taken.');

    const newUser = UserFactory.createNew({ username: trimmed, email: email?.trim() || '', password });
    UserRepository.save(newUser);

    return ok(newUser);
  },
};

export default AuthService;
