import "dotenv/config";
import { createServer } from "node:http";
import app from "./app.js";
import logger from "./utils/logger.js";
import sequelize, { connectDB } from "./config/db.js";
import { assertJwtConfig } from "./utils/jwt.js";
import { initSocket } from "./realtime/socket.js";
import "./models/User.js";
import "./models/Note.js";

const PORT = process.env.PORT || 5000;

/**
 * @returns {Promise<void>}
 */
const startServer = async () => {
  try {
    assertJwtConfig();
    await connectDB();
    await sequelize.sync();
    logger.info("Database synced");

    const httpServer = createServer(app);
    initSocket(httpServer);

    httpServer.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
    });

    httpServer.on(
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
