import { signupUser, loginUser, getUserById } from "../services/authService.js";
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

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
export const login = async (req, res, next) => {
  try {
    const { user, token } = await loginUser(req.body);
    logger.info({ userId: user.id }, "User logged in");
    res.status(200).json({ status: "success", data: { user, token } });
  } catch (error) {
    next(error);
  }
};

/**

 * @param {import('express').Request & { user?: { id: number } }} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
export const getMe = async (req, res, next) => {
  try {
    const user = await getUserById(req.user.id);
    res.status(200).json({ status: "success", data: { user } });
  } catch (error) {
    next(error);
  }
};
