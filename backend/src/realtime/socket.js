import { Server } from "socket.io";
import { verifyToken } from "../utils/jwt.js";
import logger from "../utils/logger.js";

export const NOTE_EVENTS = {
  created: "note:created",
  updated: "note:updated",
  deleted: "note:deleted",
};

export const MAX_SOCKETS_PER_USER = 5;
const MAX_MESSAGE_BYTES = 10000;

/** @type {import('socket.io').Server | null} */
let io = null;

/**

 * @type {Map<number, number>}
 */
const reservations = new Map();

/**
 * @param {number} userId
 * @returns {string}
 */
const userRoom = (userId) => `user:${userId}`;

/**
 * @param {number} userId
 * @returns {boolean} true when a slot was reserved
 */
const reserveSlot = (userId) => {
  const current = reservations.get(userId) ?? 0;
  if (current >= MAX_SOCKETS_PER_USER) {
    return false;
  }
  reservations.set(userId, current + 1);
  return true;
};

/**
 * @param {number} userId
 * @returns {void}
 */
const releaseSlot = (userId) => {
  const current = reservations.get(userId) ?? 0;
  if (current <= 1) {
    reservations.delete(userId);
  } else {
    reservations.set(userId, current - 1);
  }
};

/**
 
 * @param {import('socket.io').Server} server
 * @returns {(socket: import('socket.io').Socket, next: (error?: Error) => void) => void}
 */
export const createAdmission = (server) => (socket, next) => {
  const token = socket.handshake.auth?.token;
  if (typeof token !== "string" || token.length === 0) {
    return next(new Error("Authentication required"));
  }

  let userId;
  try {
    userId = verifyToken(token).id;
  } catch {
    return next(new Error("Invalid or expired token"));
  }

  
  if (socket.conn.readyState !== "open") {
    return next(new Error("Connection closed"));
  }

 
  const room = server.sockets.adapter.rooms.get(userRoom(userId));
  if ((room && room.size >= MAX_SOCKETS_PER_USER) || !reserveSlot(userId)) {
    return next(new Error("Too many connections"));
  }

  
  let released = false;
  const release = () => {
    if (!released) {
      released = true;
      releaseSlot(userId);
    }
  };


  socket.once("disconnect", release);

  socket.conn.once("close", release);

  socket.data.userId = userId;
  return next();
};

/**
 
 * @param {import('http').Server} httpServer
 * @returns {import('socket.io').Server}
 */
export const initSocket = (httpServer) => {
  const server = new Server(httpServer, {
    cors: { origin: process.env.CORS_ORIGIN || "http://localhost:5173" },
    maxHttpBufferSize: MAX_MESSAGE_BYTES,
    serveClient: false,
  });

  server.use(createAdmission(server));

  server.on("connection", (socket) => {
    const { userId } = socket.data;
    socket.join(userRoom(userId));
    logger.info({ userId }, "Socket connected");
    socket.on("disconnect", () =>
      logger.info({ userId }, "Socket disconnected"),
    );
  });

  io = server;
  return server;
};

/**
 
 * @param {number} userId
 * @param {string} event
 * @param {unknown} payload
 * @returns {void}
 */
export const emitToUser = (userId, event, payload) => {
  if (!io) {
    return;
  }
  try {
    io.to(userRoom(userId)).emit(event, payload);
  } catch (error) {
    logger.error({ err: error, userId, event }, "Failed to emit socket event");
  }
};

/**

 * @returns {Promise<void>}
 */
export const closeSocket = () =>
  new Promise((resolve) => {
    const server = io;
    io = null;
    reservations.clear();
    if (!server) {
      resolve();
      return;
    }
    server.close(() => resolve());
  });
