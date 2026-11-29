import express from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import logger from "./utils/logger.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use(pinoHttp({ logger }));

/**
 * Health check route to verify the server is running.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", message: "Server is running" });
});

export default app;
