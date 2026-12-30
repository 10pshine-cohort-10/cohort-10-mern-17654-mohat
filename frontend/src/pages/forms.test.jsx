import PropTypes from "prop-types";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it, jest } from "@jest/globals";
import {
  AuthContext,
  SignInAfterSignupError,
  getReturnPath,
} from "../auth/AuthContext.js";
import { ApiError } from "../services/apiClient.js";
import {
  validateCurrentPassword,
  validateEmail,
  validateLogin,
  validateName,
  validateNewPassword,
  validateSignup,
} from "../utils/validation.js";
import LoginPage from "./LoginPage.jsx";
import SignupPage from "./SignupPage.jsx";

describe("validation", () => {
  describe("validateName", () => {
    it("accepts a normal name and trims spaces", () => {
      expect(validateName("  Mohit  ")).toBe("");
    });

    it("rejects an empty, too short or too long name", () => {
      expect(validateName("   ")).toBe("Enter your name.");
      expect(validateName("A")).toMatch(/at least 2/);
      expect(validateName("a".repeat(101))).toMatch(/under 100/);
      expect(validateName("a".repeat(100))).toBe("");
    });
  });

  describe("validateEmail", () => {
    it("accepts a normal address", () => {
      expect(validateEmail("mohit@test.com")).toBe("");
      expect(validateEmail("  mohit@test.com  ")).toBe("");
    });

    it("rejects an empty address and addresses without a domain", () => {
      expect(validateEmail("")).toBe("Enter your email address.");
      expect(validateEmail("mohit")).toMatch(/valid email/);
      expect(validateEmail("mohit@test")).toMatch(/valid email/);
      expect(validateEmail("mo hit@test.com")).toMatch(/valid email/);
    });

    it("rejects an address longer than 255 characters", () => {
      expect(validateEmail(`${"a".repeat(250)}@b.com`)).toMatch(/valid email/);
    });
  });

  describe("validateNewPassword", () => {
    it("requires 8 characters", () => {
      expect(validateNewPassword("")).toBe("Choose a password.");
      expect(validateNewPassword("1234567")).toMatch(/at least 8/);
      expect(validateNewPassword("12345678")).toBe("");
    });

    it("limits the length in bytes, not characters", () => {
      expect(validateNewPassword("a".repeat(72))).toBe("");
      expect(validateNewPassword("a".repeat(73))).toMatch(/too long/);
      expect(validateNewPassword("é".repeat(36))).toBe(""); // 72 bytes
      expect(validateNewPassword("é".repeat(37))).toMatch(/too long/); // 74 bytes
    });
  });

  describe("validateCurrentPassword", () => {
    it("only needs the password to be present and within the byte limit", () => {
      expect(validateCurrentPassword("")).toBe("Enter your password.");
      expect(validateCurrentPassword("x")).toBe("");
      expect(validateCurrentPassword("a".repeat(73))).toMatch(/too long/);
    });
  });

  describe("validateSignup and validateLogin", () => {
    it("return no errors for valid input", () => {
      expect(
        validateSignup({
          name: "Mohit",
          email: "mohit@test.com",
          password: "secret1234",
        }),
      ).toEqual({});
      expect(validateLogin({ email: "mohit@test.com", password: "x" })).toEqual(
        {},
      );
    });

    it("return the errors in form order", () => {
      expect(
        Object.keys(validateSignup({ name: "", email: "", password: "" })),
      ).toEqual(["name", "email", "password"]);
      expect(Object.keys(validateLogin({ email: "", password: "" }))).toEqual([
        "email",
        "password",
      ]);
    });

    it("only list the fields that have a problem", () => {
      const errors = validateSignup({
        name: "Mohit",
        email: "nope",
        password: "secret1234",
      });

      expect(Object.keys(errors)).toEqual(["email"]);
    });
  });
});

describe("getReturnPath", () => {
  const pathFor = (from) => getReturnPath({ state: { from } });

  it("goes to the home page when no page was remembered", () => {
    expect(getReturnPath({})).toBe("/");
    expect(getReturnPath({ state: null })).toBe("/");
    expect(getReturnPath({ state: {} })).toBe("/");
    expect(pathFor({})).toBe("/");
  });

  it("keeps the path, the query string and the fragment", () => {
    expect(pathFor({ pathname: "/notes" })).toBe("/notes");
    expect(pathFor({ pathname: "/notes", search: "?page=2&q=milk" })).toBe(
      "/notes?page=2&q=milk",
    );
    expect(
      pathFor({ pathname: "/notes", search: "?page=2", hash: "#top" }),
    ).toBe("/notes?page=2#top");
    expect(pathFor({ pathname: "/notes", hash: "#top" })).toBe("/notes#top");
  });

  it("drops a query string or fragment that is not written as one", () => {
    expect(pathFor({ pathname: "/notes", search: "page=2", hash: "top" })).toBe(
      "/notes",
    );
    expect(pathFor({ pathname: "/notes", search: 42, hash: {} })).toBe(
      "/notes",
    );
  });

  it("never returns an address that leaves the app", () => {
    expect(pathFor({ pathname: "//evil.example.com" })).toBe("/");
    expect(pathFor({ pathname: "/\\evil.example.com" })).toBe("/");
    expect(pathFor({ pathname: "https://evil.example.com" })).toBe("/");
    expect(pathFor({ pathname: "notes" })).toBe("/");
    expect(pathFor({ pathname: 42 })).toBe("/");
  });
});

const makeAuth = (overrides = {}) => ({
  user: null,
  status: "anonymous",
  signIn: jest.fn().mockResolvedValue(undefined),
  signUp: jest.fn().mockResolvedValue(undefined),
  signOut: jest.fn(),
  ...overrides,
});

/** A stand-in page that shows where the user landed and what was passed along. */
const Marker = ({ label }) => {
  const location = useLocation();
  const from = location.state?.from;
  return (
    <p>
      {label}
      {from ? ` wanted ${from.pathname}` : ""}
      {location.state?.accountCreated ? " account created" : ""}
    </p>
  );
};

Marker.propTypes = { label: PropTypes.string.isRequired };

/** Shows the full address, so tests can check the query string and fragment. */
const Where = ({ label }) => {
  const location = useLocation();
  return (
    <p>
      {label} at {location.pathname}
      {location.search}
      {location.hash}
    </p>
  );
};

Where.propTypes = { label: PropTypes.string.isRequired };

const renderPage = (page, auth, entry = "/page") =>
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/page" element={page} />
          <Route path="/" element={<p>home page</p>} />
          <Route path="/dashboard" element={<Where label="dashboard" />} />
          <Route path="/signup" element={<Marker label="sign up page" />} />
          <Route path="/login" element={<Marker label="sign in page" />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );

const WANTED_DASHBOARD = {
  pathname: "/dashboard",
  search: "?tab=2",
  hash: "#top",
};

describe("LoginPage", () => {
  it("shows an error under each empty field and moves focus to the first one", async () => {
    const auth = makeAuth();
    const user = userEvent.setup();
    renderPage(<LoginPage />, auth);

    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByText("Enter your email address.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(screen.getByLabelText("Email")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(auth.signIn).not.toHaveBeenCalled();
  });

  it("clears the error of a field as soon as the user types in it", async () => {
    const user = userEvent.setup();
    renderPage(<LoginPage />, makeAuth());
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await user.type(screen.getByLabelText("Email"), "a");

    expect(
      screen.queryByText("Enter your email address."),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
  });

  it("signs in with the trimmed email and the password exactly as typed", async () => {
    const auth = makeAuth();
    const user = userEvent.setup();
    renderPage(<LoginPage />, auth);

    await user.type(screen.getByLabelText("Email"), "  mohit@test.com  ");
    await user.type(screen.getByLabelText("Password"), " secret1234 ");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(auth.signIn).toHaveBeenCalledWith({
      email: "mohit@test.com",
      password: " secret1234 ",
    });
  });

  it("disables the button while signing in, so the form can not be sent twice", async () => {
    const auth = makeAuth({ signIn: jest.fn(() => new Promise(() => {})) });
    const user = userEvent.setup();
    renderPage(<LoginPage />, auth);
    await user.type(screen.getByLabelText("Email"), "mohit@test.com");
    await user.type(screen.getByLabelText("Password"), "secret1234");

    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const button = screen.getByRole("button", { name: "Signing in..." });
    expect(button).toBeDisabled();
    await user.type(screen.getByLabelText("Password"), "{Enter}");
    expect(auth.signIn).toHaveBeenCalledTimes(1);
  });

  it("shows one clear message for a wrong email or password and lets the user try again", async () => {
    const auth = makeAuth({
      signIn: jest
        .fn()
        .mockRejectedValue(new ApiError("Invalid email or password", 401)),
    });
    const user = userEvent.setup();
    renderPage(<LoginPage />, auth);
    await user.type(screen.getByLabelText("Email"), "mohit@test.com");
    await user.type(screen.getByLabelText("Password"), "wrong-pass");

    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That email or password is wrong. Check both and try again.",
    );
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("removes an old error message as soon as the user edits a field", async () => {
    const auth = makeAuth({
      signIn: jest
        .fn()
        .mockRejectedValue(new ApiError("Invalid email or password", 401)),
    });
    const user = userEvent.setup();
    renderPage(<LoginPage />, auth);
    await user.type(screen.getByLabelText("Email"), "mohit@test.com");
    await user.type(screen.getByLabelText("Password"), "wrong-pass");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Password"), "!");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the message of a network failure and an unknown error in plain words", async () => {
    const signIn = jest
      .fn()
      .mockRejectedValueOnce(
        new ApiError(
          "Could not reach the server. Check your connection and try again.",
          0,
        ),
      )
      .mockRejectedValueOnce(new Error("boom: internal details"));
    const user = userEvent.setup();
    renderPage(<LoginPage />, makeAuth({ signIn }));
    await user.type(screen.getByLabelText("Email"), "mohit@test.com");
    await user.type(screen.getByLabelText("Password"), "secret1234");

    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach the server",
    );

    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Something went wrong. Please try again.",
      ),
    );
    expect(screen.queryByText(/internal details/)).not.toBeInTheDocument();
  });

  it("shows and hides the password", async () => {
    const user = userEvent.setup();
    renderPage(<LoginPage />, makeAuth());
    const field = screen.getByLabelText("Password");
    expect(field).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(field).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(field).toHaveAttribute("type", "password");
  });

  it("links to the sign up page", async () => {
    const user = userEvent.setup();
    renderPage(<LoginPage />, makeAuth());

    await user.click(screen.getByRole("link", { name: "Create one" }));

    expect(screen.getByText("sign up page")).toBeInTheDocument();
  });

  it("keeps the page the user wanted when they go to the sign up page", async () => {
    const user = userEvent.setup();
    renderPage(<LoginPage />, makeAuth(), {
      pathname: "/page",
      state: { from: WANTED_DASHBOARD },
    });

    await user.click(screen.getByRole("link", { name: "Create one" }));

    expect(
      screen.getByText("sign up page wanted /dashboard"),
    ).toBeInTheDocument();
  });

  it("tells the user when the account was just created", () => {
    renderPage(<LoginPage />, makeAuth(), {
      pathname: "/page",
      state: { accountCreated: true },
    });

    expect(screen.getByRole("status")).toHaveTextContent(
      "Your account was created. Sign in to continue.",
    );
  });

  it("does not show that message otherwise", () => {
    renderPage(<LoginPage />, makeAuth());

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  describe("when the user is already signed in", () => {
    const signedIn = makeAuth({ status: "authenticated" });

    it("goes to the page the user wanted to open, with its query string and fragment", () => {
      renderPage(<LoginPage />, signedIn, {
        pathname: "/page",
        state: { from: WANTED_DASHBOARD },
      });

      expect(
        screen.getByText("dashboard at /dashboard?tab=2#top"),
      ).toBeInTheDocument();
    });

    it("goes home when there is no remembered page", () => {
      renderPage(<LoginPage />, signedIn);

      expect(screen.getByText("home page")).toBeInTheDocument();
    });

    it("never follows an address that leaves the app", () => {
      const entry = {
        pathname: "/page",
        state: { from: { pathname: "//evil.example.com" } },
      };

      renderPage(<LoginPage />, signedIn, entry);

      expect(screen.getByText("home page")).toBeInTheDocument();
    });
  });

  it("shows nothing while the session is being restored", () => {
    const { container } = renderPage(
      <LoginPage />,
      makeAuth({ status: "loading" }),
    );

    expect(container).toBeEmptyDOMElement();
  });
});

describe("SignupPage", () => {
  const fillIn = async (
    user,
    { name = "Mohit", email = "mohit@test.com", password = "secret1234" } = {},
  ) => {
    await user.type(screen.getByLabelText("Name"), name);
    await user.type(screen.getByLabelText("Email"), email);
    await user.type(screen.getByLabelText("Password"), password);
  };

  it("shows the errors in form order and focuses the first invalid field", async () => {
    const auth = makeAuth();
    const user = userEvent.setup();
    renderPage(<SignupPage />, auth);

    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByText("Enter your name.")).toBeInTheDocument();
    expect(screen.getByText("Enter your email address.")).toBeInTheDocument();
    expect(screen.getByText("Choose a password.")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveFocus();
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it("points out a password that is too short", async () => {
    const user = userEvent.setup();
    renderPage(<SignupPage />, makeAuth());
    await fillIn(user, { password: "short" });

    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      screen.getByText("Use at least 8 characters.", {
        selector: "p.text-danger",
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveFocus();
  });

  it("creates the account with trimmed name and email", async () => {
    const auth = makeAuth();
    const user = userEvent.setup();
    renderPage(<SignupPage />, auth);
    await fillIn(user, { name: "  Mohit  ", email: "  mohit@test.com " });

    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(auth.signUp).toHaveBeenCalledWith({
      name: "Mohit",
      email: "mohit@test.com",
      password: "secret1234",
    });
  });

  it('shows the "already registered" message under the email field and focuses it', async () => {
    const auth = makeAuth({
      signUp: jest
        .fn()
        .mockRejectedValue(new ApiError("Email is already registered", 409)),
    });
    const user = userEvent.setup();
    renderPage(<SignupPage />, auth);
    await fillIn(user);

    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByText(
        "That email is already registered. Try signing in.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(
      screen.getByRole("button", { name: "Create account" }),
    ).toBeEnabled();
  });

  it("shows other failures in an alert and hides unknown error details", async () => {
    const signUp = jest
      .fn()
      .mockRejectedValueOnce(
        new ApiError(
          "Could not reach the server. Check your connection and try again.",
          0,
        ),
      )
      .mockRejectedValueOnce(new ApiError("password: Too small", 400))
      .mockRejectedValueOnce(new Error("boom: internal details"));
    const user = userEvent.setup();
    renderPage(<SignupPage />, makeAuth({ signUp }));
    await fillIn(user);
    const submit = screen.getByRole("button", { name: "Create account" });

    await user.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach the server",
    );

    await user.click(submit);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Check the details you entered and try again.",
      ),
    );

    await user.click(submit);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Something went wrong. Please try again.",
      ),
    );
    expect(screen.queryByText(/internal details/)).not.toBeInTheDocument();
  });

  it("removes an old error message as soon as the user edits a field", async () => {
    const auth = makeAuth({
      signUp: jest.fn().mockRejectedValue(new ApiError("Server is busy", 503)),
    });
    const user = userEvent.setup();
    renderPage(<SignupPage />, auth);
    await fillIn(user);
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Name"), "x");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("disables the button while the account is created", async () => {
    const auth = makeAuth({ signUp: jest.fn(() => new Promise(() => {})) });
    const user = userEvent.setup();
    renderPage(<SignupPage />, auth);
    await fillIn(user);

    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      screen.getByRole("button", { name: "Creating account..." }),
    ).toBeDisabled();
  });

  it("moves on to the sign in page when the account exists but signing in failed", async () => {
    const auth = makeAuth({
      signUp: jest
        .fn()
        .mockRejectedValue(
          new SignInAfterSignupError(new Error("rate limited")),
        ),
    });
    const user = userEvent.setup();
    renderPage(<SignupPage />, auth, {
      pathname: "/page",
      state: { from: WANTED_DASHBOARD },
    });
    await fillIn(user);

    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByText("sign in page wanted /dashboard account created"),
    ).toBeInTheDocument();
    expect(auth.signUp).toHaveBeenCalledTimes(1);
  });

  it("links to the sign in page", async () => {
    const user = userEvent.setup();
    renderPage(<SignupPage />, makeAuth());

    await user.click(screen.getByRole("link", { name: "Sign in" }));

    expect(screen.getByText("sign in page")).toBeInTheDocument();
  });

  it("keeps the page the user wanted when they go to the sign in page", async () => {
    const user = userEvent.setup();
    renderPage(<SignupPage />, makeAuth(), {
      pathname: "/page",
      state: { from: WANTED_DASHBOARD },
    });

    await user.click(screen.getByRole("link", { name: "Sign in" }));

    expect(
      screen.getByText("sign in page wanted /dashboard"),
    ).toBeInTheDocument();
  });

  it("goes home when the user is already signed in", () => {
    renderPage(<SignupPage />, makeAuth({ status: "authenticated" }));

    expect(screen.getByText("home page")).toBeInTheDocument();
  });

  it("goes to the page the user wanted, with its query string and fragment, once signed in", () => {
    renderPage(<SignupPage />, makeAuth({ status: "authenticated" }), {
      pathname: "/page",
      state: { from: WANTED_DASHBOARD },
    });

    expect(
      screen.getByText("dashboard at /dashboard?tab=2#top"),
    ).toBeInTheDocument();
  });
});
