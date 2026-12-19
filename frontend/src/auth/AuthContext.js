import { createContext, useContext } from "react";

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

export const AuthContext = createContext(
  /** @type {AuthValue | null} */ (null),
);

/**
 
 * @returns {AuthValue}
 */
export const useAuth = () => {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return value;
};
