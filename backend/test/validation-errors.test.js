import { expect } from "chai";
import sinon from "sinon";
import { signupSchema, loginSchema } from "../src/validators/authValidator.js";
import errorHandler from "../src/middleware/errorHandler.js";
import AppError from "../src/utils/AppError.js";

const validSignup = {
  name: "Mohit",
  email: "mohit@test.com",
  password: "secret1234",
};

describe("signupSchema", () => {
  it("trims the name and normalizes the email", () => {
    const result = signupSchema.parse({
      ...validSignup,
      name: "  Mohit  ",
      email: "  MOHIT@Test.COM ",
    });

    expect(result.name).to.equal("Mohit");
    expect(result.email).to.equal("mohit@test.com");
  });

  it("rejects unknown fields such as role", () => {
    expect(
      signupSchema.safeParse({ ...validSignup, role: "admin" }).success,
    ).to.equal(false);
  });

  it("rejects invalid emails, short names and short passwords", () => {
    expect(
      signupSchema.safeParse({ ...validSignup, email: "mohit@test" }).success,
    ).to.equal(false);
    expect(
      signupSchema.safeParse({ ...validSignup, name: "A" }).success,
    ).to.equal(false);
    expect(
      signupSchema.safeParse({ ...validSignup, password: "1234567" }).success,
    ).to.equal(false);
  });

  it("rejects an email longer than 255 characters", () => {
    const longEmail = `${"a".repeat(250)}@b.com`;

    expect(
      signupSchema.safeParse({ ...validSignup, email: longEmail }).success,
    ).to.equal(false);
  });

  it("enforces the bcrypt 72 byte limit, not a character limit", () => {
    const accepts = (password) =>
      signupSchema.safeParse({ ...validSignup, password }).success;

    expect(accepts("a".repeat(72))).to.equal(true);
    expect(accepts("a".repeat(73))).to.equal(false);
    expect(accepts("é".repeat(36))).to.equal(true); // 72 bytes
    expect(accepts("é".repeat(37))).to.equal(false); // 74 bytes
  });
});

describe("loginSchema", () => {
  it("accepts valid credentials", () => {
    expect(
      loginSchema.safeParse({ email: "mohit@test.com", password: "x" }).success,
    ).to.equal(true);
  });

  it("rejects empty, non-string and oversized passwords", () => {
    expect(
      loginSchema.safeParse({ email: "mohit@test.com", password: "" }).success,
    ).to.equal(false);
    expect(
      loginSchema.safeParse({ email: "mohit@test.com", password: ["a"] })
        .success,
    ).to.equal(false);
    expect(
      loginSchema.safeParse({
        email: "mohit@test.com",
        password: "a".repeat(73),
      }).success,
    ).to.equal(false);
  });

  it("rejects unknown fields", () => {
    expect(
      loginSchema.safeParse({
        email: "mohit@test.com",
        password: "x",
        extra: 1,
      }).success,
    ).to.equal(false);
  });
});

describe("errorHandler", () => {
  const req = { originalUrl: "/api/test", method: "GET" };

  const mockRes = (headersSent = false) => {
    const res = { headersSent };
    res.status = sinon.stub().returns(res);
    res.json = sinon.stub().returns(res);
    return res;
  };

  it("returns the status and message of an operational error", () => {
    const res = mockRes();

    errorHandler(new AppError("Not allowed", 403), req, res, sinon.stub());

    expect(res.status.calledOnceWithExactly(403)).to.equal(true);
    expect(res.json.firstCall.args[0]).to.deep.equal({
      status: "error",
      message: "Not allowed",
    });
  });

  it("hides the message of unexpected errors", () => {
    const res = mockRes();

    errorHandler(new Error("secret db details"), req, res, sinon.stub());

    expect(res.status.calledOnceWithExactly(500)).to.equal(true);
    expect(res.json.firstCall.args[0].message).to.equal(
      "Internal server error",
    );
  });

  it("maps malformed JSON to 400", () => {
    const res = mockRes();
    const error = Object.assign(new Error("bad json"), {
      type: "entity.parse.failed",
      statusCode: 400,
    });

    errorHandler(error, req, res, sinon.stub());

    expect(res.status.calledOnceWithExactly(400)).to.equal(true);
    expect(res.json.firstCall.args[0].message).to.equal(
      "Invalid JSON in request body",
    );
  });

  it("maps an oversized body to 413", () => {
    const res = mockRes();
    const error = Object.assign(new Error("too large"), {
      type: "entity.too.large",
      statusCode: 413,
    });

    errorHandler(error, req, res, sinon.stub());

    expect(res.status.calledOnceWithExactly(413)).to.equal(true);
    expect(res.json.firstCall.args[0].message).to.equal(
      "Request body is too large",
    );
  });

  it("delegates to next() when headers were already sent", () => {
    const res = mockRes(true);
    const next = sinon.stub();
    const error = new Error("late error");

    errorHandler(error, req, res, next);

    expect(next.calledOnceWithExactly(error)).to.equal(true);
    expect(res.status.called).to.equal(false);
  });
});
