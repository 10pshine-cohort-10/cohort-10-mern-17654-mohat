import { expect } from "chai";
import sinon from "sinon";
import jwt from "jsonwebtoken";
import { createServer } from "node:http";
import { io as connect } from "socket.io-client";
import Note from "../src/models/Note.js";
import { signToken } from "../src/utils/jwt.js";
import * as noteController from "../src/controllers/noteController.js";
import {
  initSocket,
  closeSocket,
  emitToUser,
  NOTE_EVENTS,
  MAX_SOCKETS_PER_USER,
} from "../src/realtime/socket.js";

const NOTE_ID = "8ca78932-558e-42af-b9e8-804be492faba";

describe("realtime", () => {
  let port;
  const clients = [];

  before(async () => {
    const httpServer = createServer();
    initSocket(httpServer);
    await new Promise((resolve) => httpServer.listen(0, resolve));
    port = httpServer.address().port;
  });

  afterEach(() => {
    sinon.restore();
    clients.splice(0).forEach((client) => client.close());
  });

  after(async () => {
    await closeSocket();
  });

  const open = (token) => {
    const client = connect(`http://localhost:${port}`, {
      auth: token === undefined ? {} : { token },
      reconnection: false,
      transports: ["websocket"],
    });
    clients.push(client);
    return client;
  };

  const connected = (client) =>
    new Promise((resolve, reject) => {
      client.on("connect", () => resolve(client));
      client.on("connect_error", reject);
    });

  const rejectedWith = (client) =>
    new Promise((resolve, reject) => {
      client.on("connect_error", (error) => resolve(error.message));
      client.on("connect", () =>
        reject(new Error("connection should have been rejected")),
      );
    });

  const nextEvent = (client, event) =>
    new Promise((resolve) => client.once(event, resolve));

  const mockRes = () => {
    const res = {};
    res.status = sinon.stub().returns(res);
    res.json = sinon.stub().returns(res);
    res.send = sinon.stub().returns(res);
    return res;
  };

  describe("authentication", () => {
    it("rejects a connection without a token", async () => {
      expect(await rejectedWith(open())).to.equal("Authentication required");
    });

    it("rejects an invalid token", async () => {
      expect(await rejectedWith(open("not-a-token"))).to.equal(
        "Invalid or expired token",
      );
    });

    it("rejects a token signed with another secret", async () => {
      const forged = jwt.sign({ sub: "1" }, "another-secret-".padEnd(64, "z"), {
        algorithm: "HS256",
      });

      expect(await rejectedWith(open(forged))).to.equal(
        "Invalid or expired token",
      );
    });

    it("accepts a valid token", async () => {
      const client = await connected(open(signToken(1)));

      expect(client.connected).to.equal(true);
    });

    it("limits the number of sockets per user", async () => {
      const token = signToken(77);
      for (let i = 0; i < MAX_SOCKETS_PER_USER; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        await connected(open(token));
      }

      expect(await rejectedWith(open(token))).to.equal("Too many connections");
    });
  });

  describe("events", () => {
    it("delivers events only to the owner", async () => {
      const owner = await connected(open(signToken(10)));
      const stranger = await connected(open(signToken(11)));
      const leaked = [];
      stranger.on(NOTE_EVENTS.created, (data) => leaked.push(data));

      const received = nextEvent(owner, NOTE_EVENTS.created);
      emitToUser(10, NOTE_EVENTS.created, { id: NOTE_ID });

      expect(await received).to.deep.equal({ id: NOTE_ID });
      await new Promise((resolve) => setTimeout(resolve, 150));
      expect(leaked).to.have.lengthOf(0);
    });

    it("delivers events to every device of the owner", async () => {
      const first = await connected(open(signToken(20)));
      const second = await connected(open(signToken(20)));

      const both = Promise.all([
        nextEvent(first, NOTE_EVENTS.updated),
        nextEvent(second, NOTE_EVENTS.updated),
      ]);
      emitToUser(20, NOTE_EVENTS.updated, { id: NOTE_ID });

      const [a, b] = await both;
      expect(a).to.deep.equal({ id: NOTE_ID });
      expect(b).to.deep.equal({ id: NOTE_ID });
    });

    it("emits note:created when a note is created through the controller", async () => {
      sinon.stub(Note, "create").callsFake(async (data) => ({
        id: NOTE_ID,
        title: data.title,
        content: data.content,
        userId: data.userId,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
      const client = await connected(open(signToken(30)));
      const received = nextEvent(client, NOTE_EVENTS.created);
      const next = sinon.stub();

      await noteController.createNote(
        { user: { id: 30 }, body: { title: "T", content: "<p>x</p>" } },
        mockRes(),
        next,
      );

      const note = await received;
      expect(note.id).to.equal(NOTE_ID);
      expect(note).to.not.have.property("userId");
      expect(next.called).to.equal(false);
    });

    it("emits note:deleted with only the id when a note is deleted", async () => {
      sinon.stub(Note, "destroy").resolves(1);
      const client = await connected(open(signToken(31)));
      const received = nextEvent(client, NOTE_EVENTS.deleted);

      await noteController.deleteNote(
        { user: { id: 31 }, validated: { params: { id: NOTE_ID } } },
        mockRes(),
        sinon.stub(),
      );

      expect(await received).to.deep.equal({ id: NOTE_ID });
    });

    it("does not emit when the service fails", async () => {
      sinon.stub(Note, "destroy").resolves(0);
      const client = await connected(open(signToken(32)));
      const events = [];
      client.on(NOTE_EVENTS.deleted, (data) => events.push(data));
      const next = sinon.stub();

      await noteController.deleteNote(
        { user: { id: 32 }, validated: { params: { id: NOTE_ID } } },
        mockRes(),
        next,
      );
      await new Promise((resolve) => setTimeout(resolve, 150));

      expect(next.firstCall.args[0].statusCode).to.equal(404);
      expect(events).to.have.lengthOf(0);
    });
  });
});
