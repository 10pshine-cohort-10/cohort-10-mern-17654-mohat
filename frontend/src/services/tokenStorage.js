const TOKEN_KEY = 'notes.token';

/**

 * @template T
 * @param {() => T} action
 * @param {T} fallback - Returned when the action throws
 * @returns {T}
 */
const safely = (action, fallback) => {
  try {
    return action();
  } catch {
    return fallback;
  }
};

/**
 * @returns {string | null}
 */
export const getStoredToken = () => safely(() => window.localStorage.getItem(TOKEN_KEY), null);

/**

 * @param {string} token
 * @returns {boolean} 
 */
export const storeToken = (token) => {
  const saved = safely(() => {
    window.localStorage.setItem(TOKEN_KEY, token);
    return window.localStorage.getItem(TOKEN_KEY) === token;
  }, false);

  if (!saved) {
    // The user stays signed in until the page is reloaded
    safely(() => window.localStorage.removeItem(TOKEN_KEY), undefined);
  }
  return saved;
};

/**

 * @param {string | null} ownToken 
 * @returns {void}
 */
export const clearStoredToken = (ownToken) => {
  if (!ownToken) {
    return;
  }
  safely(() => {
    if (window.localStorage.getItem(TOKEN_KEY) === ownToken) {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  }, undefined);
};