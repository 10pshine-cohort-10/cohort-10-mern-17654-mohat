import express from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import logger from "./utils/logger.js";
import authRoutes from "./routes/authRoutes.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "10kb" }));
app.use(
  pinoHttp({
    logger,
    serializers: {
      /**
       * @param {import('http').IncomingMessage & { id?: string | number }} req
       * @returns {{ id: string | number | undefined, method: string | undefined, url: string | undefined }}
       */
      req: (req) => ({ id: req.id, method: req.method, url: req.url }),
      /**
       * @param {import('http').ServerResponse} res
       * @returns {{ statusCode: number }}
       */
      res: (res) => ({ statusCode: res.statusCode }),
    },
  }),
);

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", message: "Server is running" });
});

app.use("/api/auth", authRoutes);


app.use(notFound);
app.use(errorHandler);

export default app;
