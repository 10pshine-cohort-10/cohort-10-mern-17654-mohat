import logger from "../utils/logger.js";

/**
 * @param {Error & { type?: string }} err
 * @returns {{ statusCode: number, message: string } | null}
 */
const mapBodyParserError = (err) => {
  if (err.type === "entity.parse.failed") {
    return { statusCode: 400, message: "Invalid JSON in request body" };
  }
  if (err.type === "entity.too.large") {
    return { statusCode: 413, message: "Request body is too large" };
  }
  return null;
};

/**
 * @param {Error & {statusCode?: number, isOperational?: boolean, type?: string}} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || 500;
  let message =
    err.isOperational === true ? err.message : "Internal server error";

  const mapped = mapBodyParserError(err);
  if (mapped) {
    statusCode = mapped.statusCode;
    message = mapped.message;
  }

  if (statusCode >= 500) {
    logger.error(
      { err, url: req.originalUrl, method: req.method },
      "Unhandled error",
    );
  } else {
    logger.warn({ url: req.originalUrl, method: req.method }, message);
  }

  return res.status(statusCode).json({ status: "error", message });
};

export default errorHandler;
