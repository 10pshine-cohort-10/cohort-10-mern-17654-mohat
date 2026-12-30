import PropTypes from "prop-types";

const VARIANTS = {
  primary: "bg-forest text-sheet hover:bg-forest/90 disabled:bg-forest/50",
  secondary:
    "border border-field bg-sheet text-ink hover:bg-paper disabled:text-graphite",
  danger: "bg-danger text-sheet hover:bg-danger/90 disabled:bg-danger/50",
};

/**
 * @param {{ variant?: 'primary' | 'secondary' | 'danger', type?: 'button' | 'submit' | 'reset', loading?: boolean, disabled?: boolean, fullWidth?: boolean, className?: string, children: import('react').ReactNode }} props
 * @returns {import('react').ReactElement}
 */
const Button = ({
  variant = "primary",
  type = "button",
  loading = false,
  disabled = false,
  fullWidth = false,
  className = "",
  children,
  ...rest
}) => (
  <button
    {...rest}
    type={type}
    disabled={disabled || loading}
    aria-busy={loading}
    className={`inline-flex h-11 items-center justify-center rounded-lg px-5 text-base font-medium transition-colors disabled:cursor-not-allowed ${
      fullWidth ? "w-full" : ""
    } ${VARIANTS[variant]} ${className}`}
  >
    {children}
  </button>
);

Button.propTypes = {
  variant: PropTypes.oneOf(["primary", "secondary", "danger"]),
  type: PropTypes.oneOf(["button", "submit", "reset"]),
  loading: PropTypes.bool,
  disabled: PropTypes.bool,
  fullWidth: PropTypes.bool,
  className: PropTypes.string,
  children: PropTypes.node.isRequired,
};

export default Button;
