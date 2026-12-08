import { Router } from "express";
import {
  createNote,
  listNotes,
  getNote,
} from "../controllers/noteController.js";
import { protect } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";
import { apiLimiter } from "../middleware/rateLimiter.js";
import {
  createNoteSchema,
  listNotesQuerySchema,
  noteIdParamSchema,
} from "../validators/noteValidator.js";

const router = Router();

router.use(apiLimiter, protect);

router.post("/", validate(createNoteSchema), createNote);
router.get("/", validate(listNotesQuerySchema, "query"), listNotes);
router.get("/:id", validate(noteIdParamSchema, "params"), getNote);

export default router;
