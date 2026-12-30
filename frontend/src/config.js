const DEVELOPMENT_API_URL = "http://localhost:5000";
export const REQUEST_TIMEOUT_MS = 15000;

/**

 * @type {string}
 */
export const API_URL = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? DEVELOPMENT_API_URL : "")
).replace(/\/+$/, "");
