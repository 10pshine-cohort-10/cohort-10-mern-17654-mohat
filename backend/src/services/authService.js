import bcrypt from "bcryptjs";
import { UniqueConstraintError } from "sequelize";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import { signToken } from "../utils/jwt.js";

const SALT_ROUNDS = 12;


const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", SALT_ROUNDS);

/**
 * @param {{ name: string, email: string, password: string }} data
 * @returns {Promise<{ id: number, name: string, email: string }>}
 */
export const signupUser = async ({ name, email, password }) => {
  try {
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({ name, email, password: hashedPassword });
    return { id: user.id, name: user.name, email: user.email };
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      throw new AppError("Email is already registered", 409);
    }
    throw error;
  }
};

/**
 * @param {{ email: string, password: string }} credentials
 * @returns {Promise<{ user: { id: number, name: string, email: string }, token: string }>}
 */
export const loginUser = async ({ email, password }) => {
  const user = await User.scope("withPassword").findOne({ where: { email } });

  const isMatch = await bcrypt.compare(
    password,
    user ? user.password : DUMMY_HASH,
  );
  if (!user || !isMatch) {
    throw new AppError("Invalid email or password", 401);
  }

  return {
    user: { id: user.id, name: user.name, email: user.email },
    token: signToken(user.id),
  };
};

/**
 
 * @param {number} id
 * @returns {Promise<{ id: number, name: string, email: string }>}
 */
export const getUserById = async (id) => {
  const user = await User.findByPk(id);
  if (!user) {
    throw new AppError("User no longer exists", 401);
  }
  return { id: user.id, name: user.name, email: user.email };
};
