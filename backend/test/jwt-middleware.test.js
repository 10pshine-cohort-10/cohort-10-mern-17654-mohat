import { expect } from "chai";
import sinon from "sinon";
import jwt from "jsonwebtoken";
import AppError from "../src/utils/AppError.js";
import { signToken, verifyToken, assertJwtConfig } from "../src/utils/jwt.js";
import { protect } from "../src/middleware/authMiddleware.js";

const getThrown = (fn) => {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return null;
};

describe("jwt utils", () => {
  it("signs and verifies a token round trip", () => {
    expect(verifyToken(signToken(7))).to.deep.equal({ id: 7 });
  });

  it("rejects a token signed with a different secret", () => {
    const forged = jwt.sign({ sub: "1" }, "another-secret-".padEnd(64, "y"), {
      algorithm: "HS256",
    });

    const error = getThrown(() => verifyToken(forged));

    expect(error).to.be.instanceOf(AppError);
    expect(error.statusCode).to.equal(401);
  });

  it("rejects an expired token", () => {
    const expired = jwt.sign({ sub: "1" }, process.env.JWT_SECRET, {
      algorithm: "HS256",
      expiresIn: -10,
    });

    expect(getThrown(() => verifyToken(expired)).statusCode).to.equal(401);
  });

  it('rejects an unsigned token using alg "none"', () => {
    const encode = (obj) =>
      Buffer.from(JSON.stringify(obj)).toString("base64url");
    const unsigned = `${encode({ alg: "none", typ: "JWT" })}.${encode({ sub: "1" })}.`;

    expect(getThrown(() => verifyToken(unsigned)).statusCode).to.equal(401);
  });

  it("rejects a token whose subject is not a positive integer", () => {
    const badSub = jwt.sign({ sub: "abc" }, process.env.JWT_SECRET, {
      algorithm: "HS256",
    });
    const noSub = jwt.sign({}, process.env.JWT_SECRET, { algorithm: "HS256" });

    expect(getThrown(() => verifyToken(badSub)).statusCode).to.equal(401);
    expect(getThrown(() => verifyToken(noSub)).statusCode).to.equal(401);
  });

  it("fails fast when JWT_SECRET is too short", () => {
    const original = process.env.JWT_SECRET;
    process.env.JWT_SECRET = "short";
    try {
      expect(() => signToken(1)).to.throw("JWT_SECRET");
    } finally {
      process.env.JWT_SECRET = original;
    }
  });
});

describe("protect middleware", () => {
  const run = (authorization) => {
    const req = {
      headers: authorization === undefined ? {} : { authorization },
    };
    const next = sinon.stub();
    protect(req, {}, next);
    return { req, next };
  };

  it("rejects requests without an Authorization header", () => {
    const { next } = run(undefined);

    expect(next.firstCall.args[0]).to.be.instanceOf(AppError);
    expect(next.firstCall.args[0].statusCode).to.equal(401);
    expect(next.firstCall.args[0].message).to.equal("Authentication required");
  });

  it("rejects a non-Bearer scheme", () => {
    expect(run("Basic abc123").next.firstCall.args[0].statusCode).to.equal(401);
  });

  it('rejects "Bearer" without a token', () => {
    expect(run("Bearer").next.firstCall.args[0].statusCode).to.equal(401);
  });

  it("rejects an invalid token", () => {
    const { next } = run("Bearer abc");

    expect(next.firstCall.args[0].message).to.equal("Invalid or expired token");
  });

  it("attaches req.user and calls next() for a valid token", () => {
    const { req, next } = run(`Bearer ${signToken(3)}`);

    expect(req.user).to.deep.equal({ id: 3 });
    expect(next.calledOnceWithExactly()).to.equal(true);
  });

  it("accepts a lowercase scheme and extra spaces", () => {
    const { req, next } = run(`bearer   ${signToken(5)}`);

    expect(req.user).to.deep.equal({ id: 5 });
    expect(next.calledOnceWithExactly()).to.equal(true);
  });
});

  it("assertJwtConfig passes with a valid secret", () => {
    expect(() => assertJwtConfig()).to.not.throw();
  });

  it("assertJwtConfig throws when JWT_SECRET is missing", () => {
    const original = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    try {
      expect(() => assertJwtConfig()).to.throw("JWT_SECRET");
    } finally {
      process.env.JWT_SECRET = original;
    }
  });
