import { TextDecoder, TextEncoder } from "node:util";
import { afterEach, jest } from "@jest/globals";
import "@testing-library/jest-dom/jest-globals";

Object.assign(globalThis, { TextEncoder, TextDecoder });


jest.mock("../config.js", () => ({
  API_URL: "http://api.test",
  REQUEST_TIMEOUT_MS: 1000,
}));


afterEach(() => {
  if (typeof window !== "undefined") {
    window.localStorage.clear();
  }
});
