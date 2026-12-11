import { z } from "zod";
import { NOTE_TITLE_MAX, NOTE_CONTENT_MAX } from "../models/Note.js";

const MAX_PAGE_SIZE = 50;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE = 10000;
const MAX_SEARCH_LENGTH = 100;

export const createNoteSchema = z
  .object({
    title: z.string().trim().min(1).max(NOTE_TITLE_MAX),
    content: z.string().max(NOTE_CONTENT_MAX).default(""),
  })
  .strict();

export const updateNoteSchema = z
  .object({
    title: z.string().trim().min(1).max(NOTE_TITLE_MAX).optional(),
    content: z.string().max(NOTE_CONTENT_MAX).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field (title or content) must be provided",
  });

export const listNotesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_PAGE_SIZE)
      .default(DEFAULT_PAGE_SIZE),
    search: z.string().trim().min(1).max(MAX_SEARCH_LENGTH).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .strict()
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: "from must not be after to",
  });

export const noteIdParamSchema = z.object({ id: z.uuid() }).strict();
