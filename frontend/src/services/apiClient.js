import { API_URL, REQUEST_TIMEOUT_MS } from "../config.js";

/**

 * @typedef {{ status: 'success' | 'error', message?: string, data?: unknown }} ApiEnvelope
 */

/**
 * @typedef {{ method?: string, body?: unknown, signal?: AbortSignal }} RequestOptions
 */

const NO_CONTENT_STATUS = 204;
const UNAUTHORIZED_STATUS = 401;
const FALLBACK_MESSAGE = "Something went wrong. Please try again.";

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

/** @type {string | null} */
let authToken = null;

/** @type {((rejectedToken: string) => void) | null} */
let unauthorizedHandler = null;

/**
 * @param {string | null} token
 * @returns {void}
 */
export const setAuthToken = (token) => {
  authToken = token;
};

/**

 * @param {((rejectedToken: string) => void) | null} handler
 * @returns {void}
 */
export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

/**
 * @param {unknown} error
 * @returns {boolean}
 */
const isTimeout = (error) =>
  error instanceof DOMException && error.name === "TimeoutError";

/**

 * @param {unknown} error
 * @param {AbortSignal | undefined} callerSignal
 * @returns {never}
 */
const rethrowNetworkError = (error, callerSignal) => {
  if (callerSignal?.aborted) {
    throw error;
  }
  throw new ApiError(
    isTimeout(error)
      ? "The server took too long to respond. Please try again."
      : "Could not reach the server. Check your connection and try again.",
    0,
  );
};

/**

 * @param {Response} response
 * @param {AbortSignal | undefined} callerSignal
 * @returns {Promise<ApiEnvelope | null>}
 * @throws {ApiError | unknown} 
 */
const readJson = async (response, callerSignal) => {
  if (response.status === NO_CONTENT_STATUS) {
    return null;
  }

  let text;
  try {
    text = await response.text();
  } catch (error) {
    return rethrowNetworkError(error, callerSignal);
  }

  if (text.trim() === "") {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(
      "The server sent an unreadable response.",
      response.status,
    );
  }
};

/**
 * @param {string} path 
 * @param {RequestOptions} [options]
 * @returns {Promise<any>} 
 * @throws {ApiError}
 */
export const request = async (path, { method = "GET", body, signal } = {}) => {

  if (!API_URL) {
    throw new ApiError(
      "This app is not connected to its server yet. Please contact support.",
      0,
    );
  }

  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const combinedSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const sentToken = authToken;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(sentToken && { Authorization: `Bearer ${sentToken}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: combinedSignal,
    });
  } catch (error) {
    return rethrowNetworkError(error, signal);
  }

  
  if (response.status === UNAUTHORIZED_STATUS && sentToken) {
    unauthorizedHandler?.(sentToken);
  }

  let payload;
  try {
    payload = await readJson(response, signal);
  } catch (error) {
   
    if (!response.ok && error instanceof ApiError) {
      throw new ApiError(FALLBACK_MESSAGE, response.status);
    }
    throw error;
  }

  if (!response.ok) {
    throw new ApiError(payload?.message || FALLBACK_MESSAGE, response.status);
  }

  return payload?.data ?? null;
};
