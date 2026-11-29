import { Sequelize } from "sequelize";
import logger from "../utils/logger.js";

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5432,
    dialect: "postgres",
    logging: (message) => logger.debug(message),
  },
);

/**
 * Connects to the database.
 * @returns {Promise<void>}
 */
export const connectDB = async () => {
  try {
    await sequelize.authenticate();
    logger.info("Database connected successfully");
  } catch (error) {
    logger.error({ err: error }, "Unable to connect to the database");
    process.exit(1);
  }
};

export default sequelize;
