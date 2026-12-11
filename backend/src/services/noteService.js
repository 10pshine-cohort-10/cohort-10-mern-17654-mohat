import { Op, fn, col, where as sqlWhere } from "sequelize";
import Note, { NOTE_CONTENT_MAX } from "../models/Note.js";
import AppError from "../utils/AppError.js";
import { sanitizeRichText } from "../utils/sanitize.js";

const START_OF_DAY = "T00:00:00.000Z";
const END_OF_DAY = "T23:59:59.999Z";


const HTML_ENTITIES = [
  ["&lt;", "<"],
  ["&gt;", ">"],
  ["&quot;", '"'],
  ["&amp;", "&"], 
];

/**
 
 * @returns {import('sequelize').Utils.Fn}
 */
const visibleContentText = () =>
  HTML_ENTITIES.reduce(
    (expression, [entity, character]) =>
      fn("replace", expression, entity, character),
    fn("regexp_replace", col("content"), "<[^>]*>", " ", "g"),
  );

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
 
 * @param {string} value
 * @returns {string}
 */
const escapeLike = (value) => value.replace(/[\\%_]/g, "\\$&");

/**

 * @param {number} userId
 * @param {{ search?: string, from?: string, to?: string }} filters
 * @returns {Record<string | symbol, any>}
 */
const buildListWhere = (userId, { search, from, to }) => {
  const where = { userId };

  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    where[Op.or] = [
      { title: { [Op.iLike]: pattern } },
      sqlWhere(visibleContentText(), "ILIKE", pattern),
    ];
  }

  if (from || to) {
    where.updatedAt = {};
    if (from) {
      where.updatedAt[Op.gte] = new Date(`${from}${START_OF_DAY}`);
    }
    if (to) {
      where.updatedAt[Op.lte] = new Date(`${to}${END_OF_DAY}`);
    }
  }

  return where;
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
 * @param {{ page: number, limit: number, search?: string, from?: string, to?: string }} options
 * @returns {Promise<{ notes: Omit<NoteDto, 'content'>[], pagination: { page: number, limit: number, total: number, totalPages: number } }>}
 */
export const listNotes = async (userId, { page, limit, search, from, to }) => {
  const { rows, count } = await Note.findAndCountAll({
    where: buildListWhere(userId, { search, from, to }),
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
