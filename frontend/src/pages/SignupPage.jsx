import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  SignInAfterSignupError,
  getReturnPath,
  useAuth,
} from "../auth/AuthContext.js";
import Alert from "../components/Alert.jsx";
import AuthLayout from "../components/AuthLayout.jsx";
import Button from "../components/Button.jsx";
import Input from "../components/Input.jsx";
import PasswordInput from "../components/PasswordInput.jsx";
import { ApiError } from "../services/apiClient.js";
import { PASSWORD_MIN_LENGTH, validateSignup } from "../utils/validation.js";

const BAD_REQUEST_STATUS = 400;
const CONFLICT_STATUS = 409;
const GENERIC_ERROR = "Something went wrong. Please try again.";
const EMAIL_TAKEN = "That email is already registered. Try signing in.";
const INITIAL_VALUES = { name: "", email: "", password: "" };

/**
 * @param {unknown} error
 * @returns {string}
 */
const signupErrorMessage = (error) => {
  if (!(error instanceof ApiError)) {
    return GENERIC_ERROR;
  }
  if (error.status === BAD_REQUEST_STATUS) {
    return "Check the details you entered and try again.";
  }
  return error.message;
};

/**
 * @returns {import('react').ReactElement | null}
 */
const SignupPage = () => {
  const { status, signUp } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (status === "loading") {
    return null;
  }
  if (status === "authenticated") {
    return <Navigate to={getReturnPath(location)} replace />;
  }

  const update = (field) => (event) => {
    const { value } = event.target;
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) {
      return;
    }
    const form = event.currentTarget;

    const found = validateSignup(values);
    setErrors(found);
    setFormError("");
    const [firstInvalid] = Object.keys(found);
    if (firstInvalid) {
      form.elements.namedItem(firstInvalid)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await signUp({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      });
    } catch (error) {
      if (error instanceof SignInAfterSignupError) {
        // The account exists now, so submitting this form again would fail.
        // Continue on the sign in page, which says what happened.
        navigate("/login", {
          replace: true,
          state: {
            accountCreated: true,
            ...(location.state?.from && { from: location.state.from }),
          },
        });
        return;
      }
      if (error instanceof ApiError && error.status === CONFLICT_STATUS) {
        setErrors({ email: EMAIL_TAKEN });
        form.elements.namedItem("email")?.focus();
      } else {
        setFormError(signupErrorMessage(error));
      }
      setSubmitting(false);
    }
  };

  // Keep the page the user wanted while they switch between sign up and sign in
  const linkState = location.state?.from
    ? { from: location.state.from }
    : undefined;

  return (
    <AuthLayout
      title="Create an account"
      subtitle="Start writing. Your notes stay private to you."
      footer={
        <>
          Already have an account?{" "}
          <Link
            to="/login"
            state={linkState}
            className="font-medium text-forest underline underline-offset-4 hover:text-ink"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form className="flex flex-col gap-5" noValidate onSubmit={handleSubmit}>
        {formError && <Alert tone="error">{formError}</Alert>}
        <Input
          label="Name"
          name="name"
          autoComplete="name"
          value={values.name}
          onChange={update("name")}
          error={errors.name}
        />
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
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          value={values.password}
          onChange={update("password")}
          error={errors.password}
        />
        <Button type="submit" fullWidth loading={submitting} className="mt-1">
          {submitting ? "Creating account..." : "Create account"}
        </Button>
      </form>
    </AuthLayout>
  );
};

export default SignupPage;
