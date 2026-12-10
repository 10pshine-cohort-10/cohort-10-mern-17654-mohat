import Note, { NOTE_CONTENT_MAX } from "../models/Note.js";
import AppError from "../utils/AppError.js";
import { sanitizeRichText } from "../utils/sanitize.js";

/**
 * @typedef {{ id: string, title: string, content: string, createdAt: Date, updatedAt: Date }} NoteDto
 */

/**
 * @param {import('sequelize').Model & Record<string, any>} note
 * @returns {NoteDto}
 */
const toNoteDto = (note) => ({
  id: note.id,
  title: note.title,
  content: note.content,
  createdAt: note.createdAt,
  updatedAt: note.updatedAt,
});

/**
 * @param {string} content
 * @returns {string}
 */
const prepareContent = (content) => {
  const clean = sanitizeRichText(content);
  if (clean.length > NOTE_CONTENT_MAX) {
    throw new AppError("Note content is too large after sanitization", 400);
  }
  return clean;
};

/**
 * @param {number} userId
 * @param {{ title: string, content: string }} data
 * @returns {Promise<NoteDto>}
 */
export const createNote = async (userId, { title, content }) => {
  const note = await Note.create({
    title,
    content: prepareContent(content),
    userId,
  });
  return toNoteDto(note);
};

/**
 * @param {number} userId
 * @param {{ page: number, limit: number }} options
 * @returns {Promise<{ notes: Omit<NoteDto, 'content'>[], pagination: { page: number, limit: number, total: number, totalPages: number } }>}
 */
export const listNotes = async (userId, { page, limit }) => {
  const { rows, count } = await Note.findAndCountAll({
    where: { userId },
    attributes: ["id", "title", "createdAt", "updatedAt"],
    order: [
      ["updatedAt", "DESC"],
      ["id", "ASC"],
    ],
    limit,
    offset: (page - 1) * limit,
  });

  return {
    notes: rows.map((note) => ({
      id: note.id,
      title: note.title,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    })),
    pagination: {
      page,
      limit,
      total: count,
      totalPages: Math.ceil(count / limit),
    },
  };
};

/**
 * @param {number} userId
 * @param {string} id
 * @returns {Promise<NoteDto>}
 */
export const getNoteById = async (userId, id) => {
  const note = await Note.findOne({ where: { id, userId } });
  if (!note) {
    throw new AppError("Note not found", 404);
  }
  return toNoteDto(note);
};

/**
 * @param {number} userId
 * @param {string} id
 * @param {{ title?: string, content?: string }} changes
 * @returns {Promise<NoteDto>}
 */
export const updateNote = async (userId, id, { title, content }) => {
  const values = {};
  if (title !== undefined) {
    values.title = title;
  }
  if (content !== undefined) {
    values.content = prepareContent(content);
  }

  const [count, rows] = await Note.update(values, {
    where: { id, userId },
    returning: true,
  });
  if (count === 0) {
    throw new AppError("Note not found", 404);
  }
  return toNoteDto(rows[0]);
};

/**
 * @param {number} userId
 * @param {string} id
 * @returns {Promise<void>}
 */
export const deleteNote = async (userId, id) => {
  const deleted = await Note.destroy({ where: { id, userId } });
  if (deleted === 0) {
    throw new AppError("Note not found", 404);
  }
};
