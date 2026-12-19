import { useState } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import AuthProvider from "./AuthProvider.jsx";
import { AuthContext, useAuth } from "./AuthContext.js";
import ProtectedRoute from "../components/ProtectedRoute.jsx";
import * as apiClient from "../services/apiClient.js";
import * as authService from "../services/authService.js";
import { getStoredToken, storeToken } from "../services/tokenStorage.js";

jest.mock("../services/authService.js");

const USER = { id: 1, name: "Mohit", email: "mohit@test.com" };
const CREDENTIALS = { email: "mohit@test.com", password: "secret1234" };

/** Shows the session and gives buttons for every action, so tests can drive the provider. */
const Probe = () => {
  const { user, status, signIn, signUp, signOut } = useAuth();
  const [failure, setFailure] = useState("");

  const run = (action) => async () => {
    try {
      await action();
    } catch (error) {
      setFailure(error.message);
    }
  };

  return (
    <div>
      <p data-testid="status">{status}</p>
      <p data-testid="user">{user ? user.name : "nobody"}</p>
      <p data-testid="failure">{failure}</p>
      <button onClick={run(() => signIn(CREDENTIALS))}>sign in</button>
      <button onClick={run(() => signUp({ name: "Mohit", ...CREDENTIALS }))}>
        sign up
      </button>
      <button onClick={signOut}>sign out</button>
    </div>
  );
};

const renderProvider = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );

describe("AuthProvider", () => {
  beforeEach(() => {
    authService.fetchCurrentUser.mockReset();
    authService.login.mockReset();
    authService.signup.mockReset();
  });

  afterEach(() => {
    apiClient.setAuthToken(null);
  });

  describe("on page load", () => {
    it("starts signed out when there is no stored token, without calling the server", () => {
      renderProvider();

      expect(screen.getByTestId("status")).toHaveTextContent("anonymous");
      expect(authService.fetchCurrentUser).not.toHaveBeenCalled();
    });

    it("restores the session from a stored token", async () => {
      storeToken("stored-token");
      authService.fetchCurrentUser.mockResolvedValue(USER);

      renderProvider();
      expect(screen.getByTestId("status")).toHaveTextContent("loading");

      await waitFor(() =>
        expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
      );
      expect(screen.getByTestId("user")).toHaveTextContent("Mohit");
    });

    it("sends the stored token with the restore request", async () => {
      const setAuthToken = jest.spyOn(apiClient, "setAuthToken");
      storeToken("stored-token");
      authService.fetchCurrentUser.mockResolvedValue(USER);

      renderProvider();

      await waitFor(() =>
        expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
      );
      expect(setAuthToken).toHaveBeenCalledWith("stored-token");
    });

    it("drops a token the server rejects", async () => {
      storeToken("expired-token");
      authService.fetchCurrentUser.mockRejectedValue(
        new apiClient.ApiError("Invalid or expired token", 401),
      );

      renderProvider();

      await waitFor(() =>
        expect(screen.getByTestId("status")).toHaveTextContent("anonymous"),
      );
      expect(getStoredToken()).toBeNull();
    });

    it("keeps the token when the server can not be reached, so a reload can restore the session", async () => {
      storeToken("valid-token");
      authService.fetchCurrentUser.mockRejectedValue(
        new apiClient.ApiError("Could not reach the server.", 0),
      );

      renderProvider();

      await waitFor(() =>
        expect(screen.getByTestId("status")).toHaveTextContent("anonymous"),
      );
      expect(getStoredToken()).toBe("valid-token");
    });

    it("ignores a late answer after the page was left", async () => {
      storeToken("stored-token");
      let resolveUser;
      authService.fetchCurrentUser.mockReturnValue(
        new Promise((resolve) => (resolveUser = resolve)),
      );

      const { unmount } = renderProvider();
      unmount();

      await act(async () => {
        resolveUser(USER);
      });
      expect(getStoredToken()).toBe("stored-token");
    });
  });

  describe("signing in and out", () => {
    it("stores the token and signs the user in", async () => {
      authService.login.mockResolvedValue({ user: USER, token: "new-token" });
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole("button", { name: "sign in" }));

      await waitFor(() =>
        expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
      );
      expect(authService.login).toHaveBeenCalledWith(CREDENTIALS);
      expect(getStoredToken()).toBe("new-token");
      expect(screen.getByTestId("user")).toHaveTextContent("Mohit");
    });

    it("lets a failed sign in reach the caller and stays signed out", async () => {
      authService.login.mockRejectedValue(
        new apiClient.ApiError("Invalid email or password", 401),
      );
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole("button", { name: "sign in" }));

      await waitFor(() =>
        expect(screen.getByTestId("failure")).toHaveTextContent(
          "Invalid email or password",
        ),
      );
      expect(screen.getByTestId("status")).toHaveTextContent("anonymous");
      expect(getStoredToken()).toBeNull();
    });

    it("creates the account first and then signs in with the same details", async () => {
      authService.signup.mockResolvedValue(USER);
      authService.login.mockResolvedValue({ user: USER, token: "new-token" });
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole("button", { name: "sign up" }));

      await waitFor(() =>
        expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
      );
      expect(authService.signup).toHaveBeenCalledWith({
        name: "Mohit",
        ...CREDENTIALS,
      });
      expect(authService.login).toHaveBeenCalledWith(CREDENTIALS);
    });

    it("does not sign in when creating the account fails", async () => {
      authService.signup.mockRejectedValue(
        new apiClient.ApiError("Email is already registered", 409),
      );
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole("button", { name: "sign up" }));

      await waitFor(() =>
        expect(screen.getByTestId("failure")).toHaveTextContent(
          "already registered",
        ),
      );
      expect(authService.login).not.toHaveBeenCalled();
    });

    it("clears the session on sign out", async () => {
      authService.login.mockResolvedValue({ user: USER, token: "new-token" });
      const user = userEvent.setup();
      renderProvider();
      await user.click(screen.getByRole("button", { name: "sign in" }));
      await waitFor(() =>
        expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
      );

      await user.click(screen.getByRole("button", { name: "sign out" }));

      expect(screen.getByTestId("status")).toHaveTextContent("anonymous");
      expect(screen.getByTestId("user")).toHaveTextContent("nobody");
      expect(getStoredToken()).toBeNull();
    });
  });

  describe("when the server rejects the token during use", () => {
    it("ends the session", async () => {
      const registerHandler = jest.spyOn(apiClient, "setUnauthorizedHandler");
      authService.login.mockResolvedValue({ user: USER, token: "new-token" });
      const user = userEvent.setup();
      renderProvider();
      await user.click(screen.getByRole("button", { name: "sign in" }));
      await waitFor(() =>
        expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
      );

      const onUnauthorized = registerHandler.mock.calls.find(
        ([handler]) => handler !== null,
      )[0];
      act(() => onUnauthorized());

      expect(screen.getByTestId("status")).toHaveTextContent("anonymous");
      expect(getStoredToken()).toBeNull();
    });
  });

  it("refuses to be used outside of the provider", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<Probe />)).toThrow(
      "useAuth must be used inside AuthProvider",
    );
  });
});

describe("ProtectedRoute", () => {
  const SignInMarker = () => {
    const location = useLocation();
    return <p>sign in page, wanted {location.state?.from?.pathname}</p>;
  };

  const renderAt = (status, path = "/notes") =>
    render(
      <AuthContext.Provider
        value={{
          user: null,
          status,
          signIn: jest.fn(),
          signUp: jest.fn(),
          signOut: jest.fn(),
        }}
      >
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/login" element={<SignInMarker />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/notes" element={<p>private notes</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

  it("shows a loading message while the session is being restored", () => {
    renderAt("loading");

    expect(screen.getByRole("status")).toHaveTextContent("Opening your notes");
    expect(screen.queryByText("private notes")).not.toBeInTheDocument();
  });

  it("sends visitors who are signed out to the sign in page and remembers where they were going", () => {
    renderAt("anonymous");

    expect(screen.getByText("sign in page, wanted /notes")).toBeInTheDocument();
    expect(screen.queryByText("private notes")).not.toBeInTheDocument();
  });

  it("shows the page to a signed in user", () => {
    renderAt("authenticated");

    expect(screen.getByText("private notes")).toBeInTheDocument();
  });
});
