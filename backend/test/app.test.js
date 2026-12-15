import { expect } from "chai";
import app from "../src/app.js";
import { signToken } from "../src/utils/jwt.js";

const MALFORMED_JSON = '{"title": ';
const OVER_512KB = JSON.stringify({
  title: "x",
  content: "a".repeat(600 * 1024),
});

describe("notes route middleware order", () => {
  let server;
  let baseUrl;

  before(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
  });

  const postNote = (body, token) =>
    fetch(`${baseUrl}/api/notes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body,
    });

  it("rejects unauthenticated requests before parsing the body (malformed JSON)", async () => {
    const response = await postNote(MALFORMED_JSON);

    expect(response.status).to.equal(401);
    expect((await response.json()).message).to.equal("Authentication required");
  });

  it("rejects unauthenticated requests before the 512kb parser can run", async () => {
    const response = await postNote(OVER_512KB);

    expect(response.status).to.equal(401);
  });

  it("returns 400 for malformed JSON from an authenticated user", async () => {
    const response = await postNote(MALFORMED_JSON, signToken(1));

    expect(response.status).to.equal(400);
    expect((await response.json()).message).to.equal(
      "Invalid JSON in request body",
    );
  });

  it("returns 413 for a body over 512kb from an authenticated user", async () => {
    const response = await postNote(OVER_512KB, signToken(1));

    expect(response.status).to.equal(413);
    expect((await response.json()).message).to.equal(
      "Request body is too large",
    );
  });
});
