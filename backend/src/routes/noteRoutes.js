import { Router } from "express";
import {
  createNote,
  listNotes,
  getNote,
  updateNote,
  deleteNote,
} from "../controllers/noteController.js";
import { validate } from "../middleware/validate.js";
import {
  createNoteSchema,
  updateNoteSchema,
  listNotesQuerySchema,
  noteIdParamSchema,
} from "../validators/noteValidator.js";

const router = Router();


router.post("/", validate(createNoteSchema), createNote);
router.get("/", validate(listNotesQuerySchema, "query"), listNotes);
router.get("/:id", validate(noteIdParamSchema, "params"), getNote);
router.patch(
  "/:id",
  validate(noteIdParamSchema, "params"),
  validate(updateNoteSchema),
  updateNote,
);
router.delete("/:id", validate(noteIdParamSchema, "params"), deleteNote);

export default router;
