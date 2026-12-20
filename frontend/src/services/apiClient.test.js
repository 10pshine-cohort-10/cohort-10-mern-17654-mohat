/**
 * @jest-environment node
 */
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import {
  ApiError,
  request,
  setAuthToken,
  setUnauthorizedHandler,
} from "./apiClient.js";

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const getError = async (promise) => {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  return null;
};

describe("apiClient request", () => {
  let fetchMock;

  beforeEach(() => {
    fetchMock = jest.spyOn(globalThis, "fetch");
    setAuthToken(null);
    setUnauthorizedHandler(null);
  });

  afterEach(() => {
    setAuthToken(null);
    setUnauthorizedHandler(null);
  });

  describe("successful requests", () => {
    it("returns the data part of the response", async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ status: "success", data: { notes: [] } }),
      );

      await expect(request("/api/notes")).resolves.toEqual({ notes: [] });
    });

    it("sends a JSON body with the matching header", async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ status: "success", data: null }),
      );

      await request("/api/auth/login", {
        method: "POST",
        body: { email: "a@b.com" },
      });

      const [url, options] = fetchMock.mock.calls[0];
      expect(url).toBe("http://api.test/api/auth/login");
      expect(options.method).toBe("POST");
      expect(options.body).toBe('{"email":"a@b.com"}');
      expect(options.headers["Content-Type"]).toBe("application/json");
    });

    it("sends no content type when there is no body", async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ status: "success", data: null }),
      );

      await request("/api/notes");

      expect(
        fetchMock.mock.calls[0][1].headers["Content-Type"],
      ).toBeUndefined();
    });

    it("returns null for 204 and for an empty body", async () => {
      fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
      fetchMock.mockResolvedValueOnce(new Response("", { status: 200 }));

      await expect(
        request("/api/notes/1", { method: "DELETE" }),
      ).resolves.toBeNull();
      await expect(request("/api/notes")).resolves.toBeNull();
    });
  });

  describe("authorization header", () => {
    it("adds the token while one is set and removes it afterwards", async () => {
      fetchMock.mockImplementation(async () =>
        jsonResponse({ status: "success", data: null }),
      );

      setAuthToken("abc");
      await request("/api/auth/me");
      setAuthToken(null);
      await request("/api/auth/me");

      expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(
        "Bearer abc",
      );
      expect(fetchMock.mock.calls[1][1].headers.Authorization).toBeUndefined();
    });
  });

  describe("failed responses", () => {
    it("throws an ApiError with the message sent by the backend", async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ status: "error", message: "Note not found" }, 404),
      );

      const error = await getError(request("/api/notes/1"));

      expect(error).toBeInstanceOf(ApiError);
      expect(error.status).toBe(404);
      expect(error.message).toBe("Note not found");
    });

    it("uses a safe message when the error body is empty or not JSON", async () => {
      fetchMock.mockResolvedValueOnce(new Response("", { status: 500 }));
      fetchMock.mockResolvedValueOnce(
        new Response("<html>Bad gateway</html>", { status: 502 }),
      );

      const empty = await getError(request("/api/notes"));
      const html = await getError(request("/api/notes"));

      expect(empty.status).toBe(500);
      expect(empty.message).toBe("Something went wrong. Please try again.");
      expect(html.status).toBe(502);
      expect(html.message).toBe("Something went wrong. Please try again.");
    });

    it("treats an unreadable body on a successful response as an error, not as empty data", async () => {
      fetchMock.mockResolvedValue(new Response('{"data": ', { status: 200 }));

      const error = await getError(request("/api/notes"));

      expect(error).toBeInstanceOf(ApiError);
      expect(error.message).toBe("The server sent an unreadable response.");
    });

    it("reports a body that breaks while it is being read as a network error", async () => {
      fetchMock.mockResolvedValue({
        ok: true,
        status: 200,
        text: () => Promise.reject(new TypeError("terminated")),
      });

      const error = await getError(request("/api/notes"));

      expect(error).toBeInstanceOf(ApiError);
      expect(error.status).toBe(0);
    });
  });

  describe("network failures", () => {
    it("turns a failed fetch into an ApiError with status 0", async () => {
      fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

      const error = await getError(request("/api/notes"));

      expect(error).toBeInstanceOf(ApiError);
      expect(error.status).toBe(0);
      expect(error.message).toContain("Could not reach the server");
    });

    it("explains a timeout differently", async () => {
      fetchMock.mockRejectedValue(
        new DOMException("The operation timed out.", "TimeoutError"),
      );

      const error = await getError(request("/api/notes"));

      expect(error.status).toBe(0);
      expect(error.message).toContain("took too long");
    });

    it("passes a cancellation by the caller through untouched", async () => {
      const abortError = new DOMException(
        "The operation was aborted.",
        "AbortError",
      );
      fetchMock.mockRejectedValue(abortError);
      const controller = new AbortController();
      controller.abort();

      const error = await getError(
        request("/api/notes", { signal: controller.signal }),
      );

      expect(error).toBe(abortError);
      expect(error).not.toBeInstanceOf(ApiError);
    });

    it("combines the caller signal with its own timeout", async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ status: "success", data: null }),
      );
      const controller = new AbortController();

      await request("/api/notes", { signal: controller.signal });
      controller.abort();

      expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
    });
  });

  describe("when no server address is configured", () => {
    it("refuses to send anything, so passwords and tokens go nowhere", async () => {
      jest.resetModules();
      jest.doMock("../config.js", () => ({
        API_URL: "",
        REQUEST_TIMEOUT_MS: 1000,
      }));
      const unconfigured = await import("./apiClient.js");
      unconfigured.setAuthToken("secret-token");

      const error = await getError(
        unconfigured.request("/api/auth/login", {
          method: "POST",
          body: { password: "secret1234" },
        }),
      );

      expect(error).toBeInstanceOf(unconfigured.ApiError);
      expect(error.status).toBe(0);
      expect(error.message).toContain("not connected to its server");
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("unauthorized handler", () => {
    it("runs when the server rejects a request that carried a token", async () => {
      const handler = jest.fn();
      setUnauthorizedHandler(handler);
      setAuthToken("expired");
      fetchMock.mockResolvedValue(
        jsonResponse(
          { status: "error", message: "Invalid or expired token" },
          401,
        ),
      );

      const error = await getError(request("/api/notes"));

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith("expired");
      expect(error.status).toBe(401);
    });

    it("reports the token that was sent, even if the token changed while the request was running", async () => {
      const handler = jest.fn();
      setUnauthorizedHandler(handler);
      setAuthToken("old-token");
      fetchMock.mockImplementation(async () => {
        setAuthToken("new-token");
        return jsonResponse(
          { status: "error", message: "Invalid or expired token" },
          401,
        );
      });

      await getError(request("/api/notes"));

      expect(handler).toHaveBeenCalledWith("old-token");
    });

    it("does not run for a wrong password, because that request has no token", async () => {
      const handler = jest.fn();
      setUnauthorizedHandler(handler);
      fetchMock.mockResolvedValue(
        jsonResponse(
          { status: "error", message: "Invalid email or password" },
          401,
        ),
      );

      const error = await getError(
        request("/api/auth/login", { method: "POST", body: {} }),
      );

      expect(handler).not.toHaveBeenCalled();
      expect(error.status).toBe(401);
    });

    it("does not run for other errors", async () => {
      const handler = jest.fn();
      setUnauthorizedHandler(handler);
      setAuthToken("valid");
      fetchMock.mockResolvedValue(
        jsonResponse({ status: "error", message: "Note not found" }, 404),
      );

      await getError(request("/api/notes/1"));

      expect(handler).not.toHaveBeenCalled();
    });
  });
});
