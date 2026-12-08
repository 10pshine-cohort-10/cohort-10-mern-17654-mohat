import * as noteService from "../services/noteService.js";
import logger from "../utils/logger.js";

/**
 * @typedef {import('express').Request & { user: { id: number }, validated?: Record<string, any> }} AuthRequest
 */

/**

 * @param {AuthRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
export const createNote = async (req, res, next) => {
  try {
    const note = await noteService.createNote(req.user.id, req.body);
    logger.info({ userId: req.user.id, noteId: note.id }, "Note created");
    res.status(201).json({ status: "success", data: { note } });
  } catch (error) {
    next(error);
  }
};

/**

 * @param {AuthRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
export const listNotes = async (req, res, next) => {
  try {
    const result = await noteService.listNotes(
      req.user.id,
      req.validated.query,
    );
    res.status(200).json({ status: "success", data: result });
  } catch (error) {
    next(error);
  }
};

/**
 * @param {AuthRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
export const getNote = async (req, res, next) => {
  try {
    const note = await noteService.getNoteById(
      req.user.id,
      req.validated.params.id,
    );
    res.status(200).json({ status: "success", data: { note } });
  } catch (error) {
    next(error);
  }
};
