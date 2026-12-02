import { z } from "zod";

const MAX_PASSWORD_BYTES = 72; // bcrypt only uses the first 72 bytes

/**
 * @param {string} password
 * @returns {boolean}
 */
const withinBcryptLimit = (password) =>
  Buffer.byteLength(password, "utf8") <= MAX_PASSWORD_BYTES;

const bcryptLimitMessage = {
  message: `Password must be at most ${MAX_PASSWORD_BYTES} bytes`,
};

export const signupSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().toLowerCase().email().max(255),
    password: z.string().min(8).refine(withinBcryptLimit, bcryptLimitMessage),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(255),
    password: z.string().min(1).refine(withinBcryptLimit, bcryptLimitMessage),
  })
  .strict();
