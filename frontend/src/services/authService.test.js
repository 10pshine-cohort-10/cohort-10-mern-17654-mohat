import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { ApiError, request } from "./apiClient.js";
import { fetchCurrentUser, login, signup } from "./authService.js";
import {
  clearStoredToken,
  getStoredToken,
  storeToken,
} from "./tokenStorage.js";

jest.mock("./apiClient.js", () => ({
  ...jest.requireActual("./apiClient.js"),
  request: jest.fn(),
}));

const USER = { id: 1, name: "Mohit", email: "mohit@test.com" };

const getError = async (promise) => {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  return null;
};

describe("authService", () => {
  beforeEach(() => {
    request.mockReset();
  });

  describe("signup", () => {
    it("posts the details and returns the new user", async () => {
      request.mockResolvedValue({ user: USER });
      const data = {
        name: "Mohit",
        email: "mohit@test.com",
        password: "secret1234",
      };

      await expect(signup(data)).resolves.toEqual(USER);

      expect(request).toHaveBeenCalledWith("/api/auth/signup", {
        method: "POST",
        body: data,
      });
    });

    it("fails with a 502 ApiError when the response has no user", async () => {
      request.mockResolvedValue({});

      const error = await getError(signup({}));

      expect(error).toBeInstanceOf(ApiError);
      expect(error.status).toBe(502);
    });
  });

  describe("login", () => {
    it("posts the credentials and returns the user with the token", async () => {
      request.mockResolvedValue({ user: USER, token: "jwt-token" });
      const credentials = { email: "mohit@test.com", password: "secret1234" };

      await expect(login(credentials)).resolves.toEqual({
        user: USER,
        token: "jwt-token",
      });

      expect(request).toHaveBeenCalledWith("/api/auth/login", {
        method: "POST",
        body: credentials,
      });
    });

    it("fails when the user or a string token is missing", async () => {
      request.mockResolvedValueOnce({ user: USER });
      request.mockResolvedValueOnce({ user: USER, token: 42 });
      request.mockResolvedValueOnce(null);

      for (let attempt = 0; attempt < 3; attempt += 1) {
        const error = await getError(
          login({ email: "a@b.com", password: "x" }),
        );
        expect(error).toBeInstanceOf(ApiError);
        expect(error.status).toBe(502);
      }
    });
  });

  describe("fetchCurrentUser", () => {
    it("returns the user and passes the abort signal on", async () => {
      request.mockResolvedValue({ user: USER });
      const { signal } = new AbortController();

      await expect(fetchCurrentUser(signal)).resolves.toEqual(USER);

      expect(request).toHaveBeenCalledWith("/api/auth/me", { signal });
    });

    it("fails when the response has no user", async () => {
      request.mockResolvedValue(null);

      const error = await getError(fetchCurrentUser());

      expect(error.status).toBe(502);
    });
  });
});

describe("tokenStorage", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("stores, reads and clears the token", () => {
    expect(getStoredToken()).toBeNull();

    storeToken("abc");
    expect(getStoredToken()).toBe("abc");

    clearStoredToken("abc");
    expect(getStoredToken()).toBeNull();
  });

  it("says whether the token was saved", () => {
    expect(storeToken("abc")).toBe(true);

    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Quota exceeded");
    });
    expect(storeToken("def")).toBe(false);
  });

  it("removes an older token when the new one can not be saved, so it can not bring back another account", () => {
    storeToken("token-of-older-account");
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Quota exceeded");
    });

    storeToken("token-of-new-account");

    expect(getStoredToken()).toBeNull();
  });

  it("does not trust a save that did not really happen", () => {
    storeToken("token-of-older-account");
    // The browser accepts the write but does not keep the value
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {});

    expect(storeToken("token-of-new-account")).toBe(false);

    expect(getStoredToken()).toBeNull();
  });

  it("does not remove a token that another tab saved in the meantime", () => {
    storeToken("token-of-tab-b");

    clearStoredToken("token-of-tab-a");

    expect(getStoredToken()).toBe("token-of-tab-b");
  });

  it("removes nothing when the tab has no token of its own", () => {
    storeToken("abc");

    clearStoredToken(null);
    clearStoredToken(undefined);

    expect(getStoredToken()).toBe("abc");
  });

  it("keeps the app working when the browser blocks storage", () => {
    const blocked = () => {
      throw new Error("Storage is blocked");
    };
    jest.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    jest.spyOn(Storage.prototype, "removeItem").mockImplementation(blocked);

    expect(getStoredToken()).toBeNull();
    expect(() => storeToken("abc")).not.toThrow();
    expect(() => clearStoredToken("abc")).not.toThrow();
  });
});
