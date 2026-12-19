import PropTypes from "prop-types";

const TONES = {
  error: "border-danger/40 bg-danger/5 text-danger",
  info: "border-rule bg-sheet text-ink",
};

/**
 * @param {{ tone?: 'error' | 'info', children: import('react').ReactNode }} props
 * @returns {import('react').ReactElement}
 */
const Alert = ({ tone = "info", children }) => (
  <div
    role={tone === "error" ? "alert" : "status"}
    className={`rounded-md border px-3 py-2 text-sm ${TONES[tone]}`}
  >
    {children}
  </div>
);

Alert.propTypes = {
  tone: PropTypes.oneOf(["error", "info"]),
  children: PropTypes.node.isRequired,
};

export default Alert;
