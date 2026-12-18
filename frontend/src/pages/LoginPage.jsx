import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.js";
import Alert from "../components/Alert.jsx";
import AuthLayout from "../components/AuthLayout.jsx";
import Button from "../components/Button.jsx";
import Input from "../components/Input.jsx";
import PasswordInput from "../components/PasswordInput.jsx";
import { ApiError } from "../services/apiClient.js";
import { validateLogin } from "../utils/validation.js";

const BAD_REQUEST_STATUS = 400;
const UNAUTHORIZED_STATUS = 401;
const GENERIC_ERROR = "Something went wrong. Please try again.";
const WRONG_CREDENTIALS =
  "That email or password is wrong. Check both and try again.";
const INITIAL_VALUES = { email: "", password: "" };

/**
 * Only allows paths inside this app, so a forged history state can not send the user elsewhere.
 * @param {import('react-router-dom').Location} location
 * @returns {string}
 */
const getRedirectPath = (location) => {
  const path = location.state?.from?.pathname;
  return typeof path === "string" &&
    path.startsWith("/") &&
    !path.startsWith("//")
    ? path
    : "/";
};

/**
 * @param {unknown} error
 * @returns {string}
 */
const loginErrorMessage = (error) => {
  if (!(error instanceof ApiError)) {
    return GENERIC_ERROR;
  }
  if (error.status === UNAUTHORIZED_STATUS) {
    return WRONG_CREDENTIALS;
  }
  if (error.status === BAD_REQUEST_STATUS) {
    return "Check the details you entered and try again.";
  }
  return error.message;
};

/**
 * Sign in screen.
 * @returns {import('react').ReactElement | null}
 */
const LoginPage = () => {
  const { status, signIn } = useAuth();
  const location = useLocation();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (status === "loading") {
    return null;
  }
  if (status === "authenticated") {
    return <Navigate to={getRedirectPath(location)} replace />;
  }

  const update = (field) => (event) => {
    const { value } = event.target;
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) {
      return;
    }
    const form = event.currentTarget;

    const found = validateLogin(values);
    setErrors(found);
    setFormError("");
    const [firstInvalid] = Object.keys(found);
    if (firstInvalid) {
      form.elements.namedItem(firstInvalid)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      // On success the session changes and this page redirects, so there is nothing more to do here
      await signIn({ email: values.email.trim(), password: values.password });
    } catch (error) {
      setFormError(loginErrorMessage(error));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Your notes are right where you left them."
      footer={
        <>
          No account yet?{" "}
          <Link
            to="/signup"
            className="font-medium text-forest underline underline-offset-4 hover:text-ink"
          >
            Create one
          </Link>
        </>
      }
    >
      <form className="flex flex-col gap-5" noValidate onSubmit={handleSubmit}>
        {formError && <Alert tone="error">{formError}</Alert>}
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@example.com"
          value={values.email}
          onChange={update("email")}
          error={errors.email}
        />
        <PasswordInput
          label="Password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={values.password}
          onChange={update("password")}
          error={errors.password}
        />
        <Button type="submit" fullWidth loading={submitting} className="mt-1">
          {submitting ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </AuthLayout>
  );
};

export default LoginPage;
