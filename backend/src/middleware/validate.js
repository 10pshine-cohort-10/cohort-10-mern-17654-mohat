import AppError from "../utils/AppError.js";

/**
 * @param {import('zod').ZodTypeAny} schema
 * @param {'body' | 'query' | 'params'} [source]
 * @returns {import('express').RequestHandler}
 */
export const validate =
  (schema, source = "body") =>
  (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const message = result.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join(", ");
      return next(new AppError(message, 400));
    }

    if (source === "body") {
      req.body = result.data;
    } else {
      req.validated = { ...req.validated, [source]: result.data };
    }
    return next();
  };
