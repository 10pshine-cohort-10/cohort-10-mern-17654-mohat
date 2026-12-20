const TOKEN_KEY = "notes.token";



/**
 * @returns {string | null}
 */
export const getStoredToken = () => {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

/**
 * @param {string} token
 * @returns {void}
 */
export const storeToken = (token) => {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // The user stays signed in until the page is reloaded
  }
};

/**

 * @param {string | null} ownToken - The token this tab holds
 * @returns {void}
 */
export const clearStoredToken = (ownToken) => {
  if (!ownToken) {
    return;
  }
  try {
    if (window.localStorage.getItem(TOKEN_KEY) === ownToken) {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Nothing else to clean up
  }
};
