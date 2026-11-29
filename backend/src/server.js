import "dotenv/config";
import app from "./app.js";
import logger from "./utils/logger.js";
import { connectDB } from "./config/db.js";

const PORT = process.env.PORT || 5000;

/**
 * @returns {Promise<void>}
 */
const startServer = async () => {
  try {
    await connectDB();

    const server = app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
    });

    server.on(
      "error",
      /**
       * @param {Error} error
       * @returns {void}
       */
      (error) => {
        logger.error({ err: error }, "Server error");
        process.exit(1);
      },
    );
  } catch (error) {
    logger.error({ err: error }, "Failed to start application");
    process.exit(1);
  }
};

startServer().catch((error) => {
  logger.error({ err: error }, "Unhandled startup failure");
  process.exit(1);
});
