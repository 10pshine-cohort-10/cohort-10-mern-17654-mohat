import { expect } from "chai";
import sinon from "sinon";
import { signToken } from "../src/utils/jwt.js";
import {
  createAdmission,
  MAX_SOCKETS_PER_USER,
} from "../src/realtime/socket.js";

const USER_ID = 95;

const fakeServer = () => ({ sockets: { adapter: { rooms: new Map() } } });

const fakeSocket = (readyState = "open") => ({
  handshake: { auth: { token: signToken(USER_ID) } },
  conn: { readyState, once: sinon.stub() },
  data: {},
});

describe("socket admission", () => {
  const admitted = [];

  
  afterEach(() => {
    admitted
      .splice(0)
      .forEach((socket) => socket.conn.once.firstCall.args[1]());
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

  it("does not reserve a slot for a connection that already closed", () => {
    const admission = createAdmission(fakeServer());
    const closed = fakeSocket("closed");

    const next = admit(admission, closed);

    expect(next.firstCall.args[0].message).to.equal("Connection closed");
    expect(closed.conn.once.called).to.equal(false);

    
    for (let i = 0; i < MAX_SOCKETS_PER_USER; i += 1) {
      expect(wasAdmitted(admit(admission, fakeSocket()))).to.equal(true);
    }
    expect(admit(admission, fakeSocket()).firstCall.args[0].message).to.equal(
      "Too many connections",
    );
  });

  it("releases a slot exactly once when the connection closes", () => {
    const admission = createAdmission(fakeServer());
    const sockets = Array.from({ length: MAX_SOCKETS_PER_USER }, () =>
      fakeSocket(),
    );
    sockets.forEach((socket) => admit(admission, socket));

    const close = sockets[0].conn.once.firstCall.args[1];
    close();
    close(); 

    expect(wasAdmitted(admit(admission, fakeSocket()))).to.equal(true);
    expect(admit(admission, fakeSocket()).firstCall.args[0].message).to.equal(
      "Too many connections",
    );
  });
});
