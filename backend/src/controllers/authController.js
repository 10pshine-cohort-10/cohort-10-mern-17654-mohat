import { signupUser } from "../services/authService.js";
import logger from "../utils/logger.js";

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
export const signup = async (req, res, next) => {
  try {
    const user = await signupUser(req.body);
    logger.info({ userId: user.id }, "User signed up");
    res.status(201).json({ status: "success", data: { user } });
  } catch (error) {
    next(error);
  }
};
