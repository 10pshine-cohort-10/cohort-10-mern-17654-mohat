
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 100;
export const EMAIL_MAX_LENGTH = 255;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72; // bcrypt ignores everything after 72 bytes

const PASSWORD_TOO_LONG = `That password is too long. Use ${PASSWORD_MAX_BYTES} bytes or fewer.`;

/**
 * @param {string} value
 * @returns {number}
 */
const byteLength = (value) => new TextEncoder().encode(value).length;

/**
 * @param {Record<string, string>} errors
 * @returns {Record<string, string>} Only the fields that have a message
 */
const withoutEmpty = (errors) =>
  Object.fromEntries(Object.entries(errors).filter(([, message]) => message));

/**
 * @param {string} value
 * @returns {string} An error message, or an empty string when the value is fine
 */
export const validateName = (value) => {
  const name = value.trim();
  if (!name) {
    return "Enter your name.";
  }
  if (name.length < NAME_MIN_LENGTH) {
    return `Your name needs at least ${NAME_MIN_LENGTH} characters.`;
  }
  if (name.length > NAME_MAX_LENGTH) {
    return `Keep your name under ${NAME_MAX_LENGTH} characters.`;
  }
  return "";
};

/**
 * @param {string} value
 * @returns {string}
 */
export const validateEmail = (value) => {
  const email = value.trim();
  if (!email) {
    return "Enter your email address.";
  }
  if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    return "Enter a valid email address, like you@example.com.";
  }
  return "";
};

/**
 * @param {string} value
 * @returns {string}
 */
export const validateNewPassword = (value) => {
  if (!value) {
    return "Choose a password.";
  }
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (byteLength(value) > PASSWORD_MAX_BYTES) {
    return PASSWORD_TOO_LONG;
  }
  return "";
};

/**
 * @param {string} value
 * @returns {string}
 */
export const validateCurrentPassword = (value) => {
  if (!value) {
    return "Enter your password.";
  }
  if (byteLength(value) > PASSWORD_MAX_BYTES) {
    return PASSWORD_TOO_LONG;
  }
  return "";
};

/**
 * @param {{ name: string, email: string, password: string }} values
 * @returns {Record<string, string>} Errors by field name, in form order
 */
export const validateSignup = ({ name, email, password }) =>
  withoutEmpty({
    name: validateName(name),
    email: validateEmail(email),
    password: validateNewPassword(password),
  });

/**
 * @param {{ email: string, password: string }} values
 * @returns {Record<string, string>} Errors by field name, in form order
 */
export const validateLogin = ({ email, password }) =>
  withoutEmpty({
    email: validateEmail(email),
    password: validateCurrentPassword(password),
  });
