import logger from "../utils/logger.js";

/**
 
 * @param {Error & {statusCode?: number, isOperational?: boolean}} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const isOperational = err.isOperational === true;

  if (statusCode >= 500) {
    logger.error(
      { err, url: req.originalUrl, method: req.method },
      "Unhandled error",
    );
  } else {
    logger.warn({ url: req.originalUrl, method: req.method }, err.message);
  }

  res.status(statusCode).json({
    status: "error",
    message: isOperational ? err.message : "Internal server error",
  });
};

export default errorHandler;
