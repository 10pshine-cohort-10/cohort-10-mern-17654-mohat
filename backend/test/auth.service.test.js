import { expect } from "chai";
import sinon from "sinon";
import bcrypt from "bcryptjs";
import { UniqueConstraintError } from "sequelize";
import User from "../src/models/User.js";
import AppError from "../src/utils/AppError.js";
import {
  signupUser,
  loginUser,
  getUserById,
} from "../src/services/authService.js";
import { signup, login, getMe } from "../src/controllers/authController.js";
import { verifyToken } from "../src/utils/jwt.js";

const PASSWORD = "secret1234";
const PASSWORD_HASH = bcrypt.hashSync(PASSWORD, 4);
const DB_USER = {
  id: 1,
  name: "Mohit",
  email: "mohit@test.com",
  password: PASSWORD_HASH,
};

const getError = async (fn) => {
  try {
    await fn();
  } catch (error) {
    return error;
  }
  return null;
};

const mockRes = () => {
  const res = {};
  res.status = sinon.stub().returns(res);
  res.json = sinon.stub().returns(res);
  return res;
};

const stubLoginLookup = (user) => {
  const findOne = sinon.stub().resolves(user);
  sinon.stub(User, "scope").withArgs("withPassword").returns({ findOne });
  return findOne;
};

describe("authService", () => {
  afterEach(() => sinon.restore());

  describe("signupUser", () => {
    it("stores a hashed password and returns only public fields", async () => {
      const create = sinon
        .stub(User, "create")
        .callsFake(async (data) => ({
          id: 1,
          name: data.name,
          email: data.email,
        }));

      const result = await signupUser({
        name: "Mohit",
        email: "mohit@test.com",
        password: PASSWORD,
      });

      const saved = create.firstCall.args[0];
      expect(saved.password).to.not.equal(PASSWORD);
      expect(await bcrypt.compare(PASSWORD, saved.password)).to.equal(true);
      expect(result).to.deep.equal({
        id: 1,
        name: "Mohit",
        email: "mohit@test.com",
      });
    });

    it("throws a 409 AppError when the email already exists", async () => {
      sinon.stub(User, "create").rejects(new UniqueConstraintError({}));

      const error = await getError(() =>
        signupUser({
          name: "Mohit",
          email: "mohit@test.com",
          password: PASSWORD,
        }),
      );

      expect(error).to.be.instanceOf(AppError);
      expect(error.statusCode).to.equal(409);
    });

    it("rethrows unexpected database errors untouched", async () => {
      sinon.stub(User, "create").rejects(new Error("db down"));

      const error = await getError(() =>
        signupUser({
          name: "Mohit",
          email: "mohit@test.com",
          password: PASSWORD,
        }),
      );

      expect(error.message).to.equal("db down");
      expect(error).to.not.be.instanceOf(AppError);
    });
  });

  describe("loginUser", () => {
    it("returns the user and a valid token for correct credentials", async () => {
      const findOne = stubLoginLookup(DB_USER);

      const result = await loginUser({
        email: "mohit@test.com",
        password: PASSWORD,
      });

      expect(findOne.firstCall.args[0]).to.deep.equal({
        where: { email: "mohit@test.com" },
      });
      expect(result.user).to.deep.equal({
        id: 1,
        name: "Mohit",
        email: "mohit@test.com",
      });
      expect(result.user).to.not.have.property("password");
      expect(verifyToken(result.token)).to.deep.equal({ id: 1 });
    });

    it("rejects a wrong password with a generic 401", async () => {
      stubLoginLookup(DB_USER);

      const error = await getError(() =>
        loginUser({ email: "mohit@test.com", password: "wrong-pass" }),
      );

      expect(error).to.be.instanceOf(AppError);
      expect(error.statusCode).to.equal(401);
      expect(error.message).to.equal("Invalid email or password");
    });

    it("uses the same 401 message when the email is not registered", async () => {
      stubLoginLookup(null);

      const error = await getError(() =>
        loginUser({ email: "nobody@test.com", password: PASSWORD }),
      );

      expect(error.statusCode).to.equal(401);
      expect(error.message).to.equal("Invalid email or password");
    });
  });

  describe("getUserById", () => {
    it("returns the public profile", async () => {
      sinon.stub(User, "findByPk").resolves(DB_USER);

      const result = await getUserById(1);

      expect(result).to.deep.equal({
        id: 1,
        name: "Mohit",
        email: "mohit@test.com",
      });
    });

    it("throws 401 when the user no longer exists", async () => {
      sinon.stub(User, "findByPk").resolves(null);

      const error = await getError(() => getUserById(99));

      expect(error.statusCode).to.equal(401);
    });
  });
});

describe("authController", () => {
  afterEach(() => sinon.restore());

  const signupBody = {
    name: "Mohit",
    email: "mohit@test.com",
    password: PASSWORD,
  };

  it("signup responds with 201 and the new user", async () => {
    sinon
      .stub(User, "create")
      .callsFake(async (data) => ({
        id: 1,
        name: data.name,
        email: data.email,
      }));
    const res = mockRes();
    const next = sinon.stub();

    await signup({ body: signupBody }, res, next);

    expect(res.status.calledOnceWithExactly(201)).to.equal(true);
    expect(res.json.firstCall.args[0].status).to.equal("success");
    expect(next.called).to.equal(false);
  });

  it("signup forwards a duplicate email error to next()", async () => {
    sinon.stub(User, "create").rejects(new UniqueConstraintError({}));
    const res = mockRes();
    const next = sinon.stub();

    await signup({ body: signupBody }, res, next);

    expect(next.firstCall.args[0]).to.be.instanceOf(AppError);
    expect(next.firstCall.args[0].statusCode).to.equal(409);
    expect(res.status.called).to.equal(false);
  });

  it("login responds with 200 and a token", async () => {
    stubLoginLookup(DB_USER);
    const res = mockRes();
    const next = sinon.stub();

    await login(
      { body: { email: "mohit@test.com", password: PASSWORD } },
      res,
      next,
    );

    expect(res.status.calledOnceWithExactly(200)).to.equal(true);
    expect(res.json.firstCall.args[0].data.token).to.be.a("string");
    expect(next.called).to.equal(false);
  });

  it("login forwards invalid credentials to next() as 401", async () => {
    stubLoginLookup(null);
    const res = mockRes();
    const next = sinon.stub();

    await login(
      { body: { email: "nobody@test.com", password: PASSWORD } },
      res,
      next,
    );

    expect(next.firstCall.args[0].statusCode).to.equal(401);
  });

  it("getMe responds with the authenticated user profile", async () => {
    sinon.stub(User, "findByPk").resolves(DB_USER);
    const res = mockRes();
    const next = sinon.stub();

    await getMe({ user: { id: 1 } }, res, next);

    expect(res.status.calledOnceWithExactly(200)).to.equal(true);
    expect(res.json.firstCall.args[0].data.user.email).to.equal(
      "mohit@test.com",
    );
  });
});
