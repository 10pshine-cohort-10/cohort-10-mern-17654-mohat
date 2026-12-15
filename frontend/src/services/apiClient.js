import { API_URL, REQUEST_TIMEOUT_MS } from "../config.js";

/**

 */
export class ApiError extends Error {
  /**
   * @param {string} message 
   * @param {number} status 
   */
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}


let authToken = null;

/**
 * @param {string | null} token
 * @returns {void}
 */
export const setAuthToken = (token) => {
  authToken = token;
};

/**

 * @param {Response} response
 * @returns {Promise<any>}
 */
const readJson = async (response) => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

/**

 * @param {string} path  
 * @param {{ method?: string, body?: unknown, signal?: AbortSignal }} [options]
 * @returns {Promise<any>}
 * @throws {ApiError}
 */
export const request = async (path, { method = "GET", body, signal } = {}) => {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const combinedSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(authToken && { Authorization: `Bearer ${authToken}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: combinedSignal,
    });
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    const message =
      error.name === "TimeoutError"
        ? "The server took too long to respond. Please try again."
        : "Could not reach the server. Check your connection and try again.";
    throw new ApiError(message, 0);
  }

  const payload = await readJson(response);

  if (!response.ok) {
    throw new ApiError(
      payload?.message || "Something went wrong. Please try again.",
      response.status,
    );
  }

  return payload?.data ?? null;
};
