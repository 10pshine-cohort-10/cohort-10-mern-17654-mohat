import AppError from "../utils/AppError.js";
import { verifyToken } from "../utils/jwt.js";

// "Bearer" scheme is case-insensitive per RFC 7235
const BEARER_PATTERN = /^Bearer\s+(\S+)$/i;

/**
 * @param {import('express').Request & { user?: { id: number } }} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
export const protect = (req, res, next) => {
  const match = BEARER_PATTERN.exec(req.headers.authorization ?? "");
  if (!match) {
    return next(new AppError("Authentication required", 401));
  }

  try {
    req.user = verifyToken(match[1]);
    return next();
  } catch (error) {
    return next(error);
  }
};
