import { ApiError, request } from "./apiClient.js";

const UNEXPECTED_RESPONSE = "The server sent an unexpected response.";
const BAD_GATEWAY = 502;

/**
 * @typedef {{ id: number, name: string, email: string }} User
 */

/**
 * @param {{ name: string, email: string, password: string }} data
 * @returns {Promise<User>}
 */
export const signup = async (data) => {
  const result = await request("/api/auth/signup", {
    method: "POST",
    body: data,
  });
  if (!result?.user) {
    throw new ApiError(UNEXPECTED_RESPONSE, BAD_GATEWAY);
  }
  return result.user;
};

/**
 * @param {{ email: string, password: string }} credentials
 * @returns {Promise<{ user: User, token: string }>}
 */
export const login = async (credentials) => {
  const result = await request("/api/auth/login", {
    method: "POST",
    body: credentials,
  });
  if (!result?.user || typeof result.token !== "string") {
    throw new ApiError(UNEXPECTED_RESPONSE, BAD_GATEWAY);
  }
  return { user: result.user, token: result.token };
};

/**
 * @param {AbortSignal} [signal]
 * @returns {Promise<User>}
 */
export const fetchCurrentUser = async (signal) => {
  const result = await request("/api/auth/me", { signal });
  if (!result?.user) {
    throw new ApiError(UNEXPECTED_RESPONSE, BAD_GATEWAY);
  }
  return result.user;
};
