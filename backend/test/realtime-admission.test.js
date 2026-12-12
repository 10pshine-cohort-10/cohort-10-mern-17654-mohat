import { expect } from "chai";
import sinon from "sinon";
import { signToken } from "../src/utils/jwt.js";
import {
  createAdmission,
  MAX_SOCKETS_PER_USER,
} from "../src/realtime/socket.js";

const USER_ID = 95;
const TOO_MANY = "Too many connections";

const fakeServer = () => ({ sockets: { adapter: { rooms: new Map() } } });

const fakeSocket = (readyState = "open") => ({
  handshake: { auth: { token: signToken(USER_ID) } },
  conn: { readyState, once: sinon.stub() },
  once: sinon.stub(),
  data: {},
});

const handlerFor = (stub, event) =>
  stub.getCalls().find((call) => call.args[0] === event)?.args[1];

/** Simulates the underlying connection closing. */
const closeConnection = (socket) => handlerFor(socket.conn.once, "close")();

/** Simulates only the namespace socket disconnecting (the connection stays open). */
const disconnectNamespace = (socket) => handlerFor(socket.once, "disconnect")();

describe("socket admission", () => {
  const admitted = [];

  // Free every slot so the module level counter is clean for other tests
  afterEach(() => {
    admitted.splice(0).forEach(closeConnection);
  });

  const admit = (admission, socket) => {
    const next = sinon.stub();
    admission(socket, next);
    if (next.calledOnceWithExactly()) {
      admitted.push(socket);
    }
    return next;
  };

  const wasAdmitted = (next) => next.firstCall.args.length === 0;

  const fill = (admission) => {
    const sockets = Array.from({ length: MAX_SOCKETS_PER_USER }, () =>
      fakeSocket(),
    );
    sockets.forEach((socket) => admit(admission, socket));
    return sockets;
  };

  it("does not reserve a slot for a connection that already closed", () => {
    const admission = createAdmission(fakeServer());
    const closed = fakeSocket("closed");

    const next = admit(admission, closed);

    expect(next.firstCall.args[0].message).to.equal("Connection closed");
    expect(closed.conn.once.called).to.equal(false);
    expect(closed.once.called).to.equal(false);

    // The full limit must still be available
    for (let i = 0; i < MAX_SOCKETS_PER_USER; i += 1) {
      expect(wasAdmitted(admit(admission, fakeSocket()))).to.equal(true);
    }
    expect(admit(admission, fakeSocket()).firstCall.args[0].message).to.equal(
      TOO_MANY,
    );
  });

  it("releases a slot when the connection closes", () => {
    const admission = createAdmission(fakeServer());
    const sockets = fill(admission);

    closeConnection(sockets[0]);

    expect(wasAdmitted(admit(admission, fakeSocket()))).to.equal(true);
    expect(admit(admission, fakeSocket()).firstCall.args[0].message).to.equal(
      TOO_MANY,
    );
  });

  it("releases a slot when only the namespace socket disconnects", () => {
    const admission = createAdmission(fakeServer());
    const sockets = fill(admission);

    disconnectNamespace(sockets[0]);

    expect(wasAdmitted(admit(admission, fakeSocket()))).to.equal(true);
    expect(admit(admission, fakeSocket()).firstCall.args[0].message).to.equal(
      TOO_MANY,
    );
  });

  it("frees only one slot when both disconnect and close fire", () => {
    const admission = createAdmission(fakeServer());
    const sockets = fill(admission);

    disconnectNamespace(sockets[0]);
    closeConnection(sockets[0]);
    closeConnection(sockets[0]); // repeated events must not free another slot

    expect(wasAdmitted(admit(admission, fakeSocket()))).to.equal(true);
    expect(admit(admission, fakeSocket()).firstCall.args[0].message).to.equal(
      TOO_MANY,
    );
  });
});
