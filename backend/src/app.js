import express from "express";
import cors from "cors";

const app = express();

app.use(cors());
app.use(express.json());

/**
 * Health check route to verify the server is running.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", message: "Server is running" });
});

export default app;
