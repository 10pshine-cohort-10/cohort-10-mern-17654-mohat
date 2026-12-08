import jwt from "jsonwebtoken";
import AppError from "./AppError.js";

const ALGORITHM = "HS256";
const MIN_SECRET_LENGTH = 32;

/**
 * @returns {string}
 */
const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be set and at least ${MIN_SECRET_LENGTH} characters long`,
    );
  }
  return secret;
};

/**
 * Signs a JWT for the given user id.
 * @param {number} userId
 * @returns {string}
 */
export const signToken = (userId) =>
  jwt.sign({ sub: String(userId) }, getSecret(), {
    algorithm: ALGORITHM,
    expiresIn: process.env.JWT_EXPIRES_IN || "1d",
  });

/**

 * @param {string} token
 * @returns {{ id: number }}
 */
export const verifyToken = (token) => {
  const secret = getSecret();
  try {
    const payload = jwt.verify(token, secret, { algorithms: [ALGORITHM] });
    const id = Number(payload.sub);
    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("Invalid token subject");
    }
    return { id };
  } catch {
    throw new AppError("Invalid or expired token", 401);
  }
};

/**

 * @returns {void}
 */
export const assertJwtConfig = () => {
  getSecret();
};
