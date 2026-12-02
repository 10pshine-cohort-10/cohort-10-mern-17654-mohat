import { Router } from "express";
import { signup } from "../controllers/authController.js";
import { validate } from "../middleware/validate.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { signupSchema } from "../validators/authValidator.js";

const router = Router();

router.post("/signup", authLimiter, validate(signupSchema), signup);

export default router;
