import { z } from "zod";
import { NOTE_TITLE_MAX, NOTE_CONTENT_MAX } from "../models/Note.js";

const MAX_PAGE_SIZE = 50;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE = 10000;
const MAX_SEARCH_LENGTH = 100;

const NUL = "\u0000";
const noNulMessage = { message: "Must not contain null characters" };

/**
 * @param {string} value
 * @returns {boolean}
 */
const hasNoNul = (value) => !value.includes(NUL);

export const createNoteSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1)
      .max(NOTE_TITLE_MAX)
      .refine(hasNoNul, noNulMessage),
    content: z
      .string()
      .max(NOTE_CONTENT_MAX)
      .refine(hasNoNul, noNulMessage)
      .default(""),
  })
  .strict();

export const updateNoteSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1)
      .max(NOTE_TITLE_MAX)
      .refine(hasNoNul, noNulMessage)
      .optional(),
    content: z
      .string()
      .max(NOTE_CONTENT_MAX)
      .refine(hasNoNul, noNulMessage)
      .optional(),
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
    search: z
      .string()
      .trim()
      .min(1)
      .max(MAX_SEARCH_LENGTH)
      .refine(hasNoNul, noNulMessage)
      .optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .strict()
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: "from must not be after to",
  });

export const noteIdParamSchema = z.object({ id: z.uuid() }).strict();
