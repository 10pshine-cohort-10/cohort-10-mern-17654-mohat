import { createContext, useContext } from 'react';

/**
 * @typedef {'loading' | 'authenticated' | 'anonymous'} AuthStatus
 * @typedef {{
 *   user: import('../services/authService.js').User | null,
 *   status: AuthStatus,
 *   signIn: (credentials: { email: string, password: string }) => Promise<void>,
 *   signUp: (data: { name: string, email: string, password: string }) => Promise<void>,
 *   signOut: () => void
 * }} AuthValue
 */

export const AuthContext = createContext(/** @type {AuthValue | null} */ (null));

/**
 * @returns {AuthValue}
 */
export const useAuth = () => {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return value;
};

/**
 */
export class SignInAfterSignupError extends Error {
  /**
   * @param {unknown} cause - The error of the failed sign in
   */
  constructor(cause) {
    super('Your account was created, but signing in failed.');
    this.name = 'SignInAfterSignupError';
    this.cause = cause;
  }
}

/**
 * @param {{ state?: { from?: { pathname?: unknown, search?: unknown, hash?: unknown } } | null }} location
 * @returns {string}
 */
export const getReturnPath = (location) => {
  const from = location.state?.from;
  const path = from?.pathname;
  const isInternal =
    typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') && !path.includes('\\');
  if (!isInternal) {
    return '/';
  }

  const search = typeof from.search === 'string' && from.search.startsWith('?') ? from.search : '';
  const hash = typeof from.hash === 'string' && from.hash.startsWith('#') ? from.hash : '';
  return `${path}${search}${hash}`;
};