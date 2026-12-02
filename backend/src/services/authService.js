import bcrypt from "bcryptjs";
import { UniqueConstraintError } from "sequelize";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";

const SALT_ROUNDS = 12;

/**
 * @param {{ name: string, email: string, password: string }} data
 * @returns {Promise<{ id: number, name: string, email: string }>}
 */
export const signupUser = async ({ name, email, password }) => {
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    const user = await User.create({ name, email, password: hashedPassword });
    return { id: user.id, name: user.name, email: user.email };
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      throw new AppError("Email is already registered", 409);
    }
    throw error;
  }
};
