import "dotenv/config";
import app from "./app.js";
import logger from "./utils/logger.js";
import { connectDB } from "./config/db.js";

const PORT = process.env.PORT || 5000;

/**
 * @returns {Promise<void>}
 */
const startServer = async () => {
  await connectDB();

  const server = app.listen(PORT, () => {
    logger.info(`Server running on port ${PORT}`);
  });

  server.on("error", (error) => {
    logger.error({ err: error }, "Failed to start server");
    process.exit(1);
  });
};

startServer();
