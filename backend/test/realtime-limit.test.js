import { expect } from "chai";
import { createServer } from "node:http";
import { io as connect } from "socket.io-client";
import { signToken } from "../src/utils/jwt.js";
import {
  initSocket,
  closeSocket,
  MAX_SOCKETS_PER_USER,
} from "../src/realtime/socket.js";

const RETRY_INTERVAL_MS = 50;
const RETRY_TIMEOUT_MS = 3000;

describe("realtime connection limit", () => {
  let port;
  const clients = [];

  before(async () => {
    const httpServer = createServer();
    initSocket(httpServer);
    await new Promise((resolve) => httpServer.listen(0, resolve));
    port = httpServer.address().port;
  });

  afterEach(() => {
    clients.splice(0).forEach((client) => client.close());
  });

  after(async () => {
    await closeSocket();
  });

  const open = (token) => {
    const client = connect(`http://localhost:${port}`, {
      auth: { token },
      reconnection: false,
      transports: ["websocket"],
    });
    clients.push(client);
    return client;
  };

  const outcome = (client) =>
    new Promise((resolve) => {
      client.on("connect", () => resolve("connected"));
      client.on("connect_error", (error) => resolve(error.message));
    });

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));


  const connectWhenFree = async (token) => {
    const deadline = Date.now() + RETRY_TIMEOUT_MS;
    let result = await outcome(open(token));
    while (result !== "connected" && Date.now() < deadline) {
      // eslint-disable-next-line no-await-in-loop
      await sleep(RETRY_INTERVAL_MS);
      // eslint-disable-next-line no-await-in-loop
      result = await outcome(open(token));
    }
    return result;
  };

  it("never admits more than the limit when connections arrive at the same time", async () => {
    const token = signToken(88);
    const attempts = MAX_SOCKETS_PER_USER + 3;

    const results = await Promise.all(
      Array.from({ length: attempts }, () => outcome(open(token))),
    );

    expect(results.filter((result) => result === "connected")).to.have.lengthOf(
      MAX_SOCKETS_PER_USER,
    );
    expect(
      results.filter((result) => result === "Too many connections"),
    ).to.have.lengthOf(3);
  });

  it("frees a slot when a socket disconnects", async () => {
    const token = signToken(89);
    const sockets = [];
    for (let i = 0; i < MAX_SOCKETS_PER_USER; i += 1) {
      const client = open(token);
      sockets.push(client);
      // eslint-disable-next-line no-await-in-loop
      expect(await outcome(client)).to.equal("connected");
    }
    expect(await outcome(open(token))).to.equal("Too many connections");

    sockets[0].close();

    expect(await connectWhenFree(token)).to.equal("connected");
  });
});
