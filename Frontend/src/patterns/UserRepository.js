/**
 * @module UserRepository
 * @description Repository Pattern — abstracts all user data access.
 * The rest of the app never touches localStorage or raw arrays directly.
 * Swap the storage backend here without changing any consumer.
 *
 * Design Pattern : Repository
 * SOLID Principle: Single Responsibility (data access only)
 *                  Dependency Inversion  (consumers depend on this interface)
 */

const STORAGE_KEY = 'gg_users';

// ─── Private helpers ──────────────────────────────────────────────────────────

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function writeAll(users) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
}

// ─── Public interface ─────────────────────────────────────────────────────────

const UserRepository = {
  /**
   * Returns every stored user.
   * @returns {User[]}
   */
  findAll() {
    return readAll();
  },

  /**
   * Finds one user by id.
   * @param {string} id
   * @returns {User|undefined}
   */
  findById(id) {
    return readAll().find(u => u.id === id);
  },

  /**
   * Case-insensitive username lookup.
   * @param {string} username
   * @returns {User|undefined}
   */
  findByUsername(username) {
    return readAll().find(
      u => u.username.toLowerCase() === username.toLowerCase()
    );
  },

  /**
   * Persists a new user (no duplicate check — caller's responsibility).
   * @param {User} user
   * @returns {User} the saved user
   */
  save(user) {
    const all = readAll();
    all.push(user);
    writeAll(all);
    return user;
  },

  /**
   * Updates an existing user by id. No-op if not found.
   * @param {User} updatedUser
   * @returns {User} the updated user
   */
  update(updatedUser) {
    const all = readAll().map(u => (u.id === updatedUser.id ? updatedUser : u));
    writeAll(all);
    return updatedUser;
  },

  /**
   * Removes a user by id.
   * @param {string} id
   */
  deleteById(id) {
    writeAll(readAll().filter(u => u.id !== id));
  },

  /**
   * Returns users sorted by rating descending (leaderboard order).
   * @returns {User[]}
   */
  leaderboard() {
    return readAll().sort((a, b) => b.rating - a.rating);
  },
};

export default UserRepository;
