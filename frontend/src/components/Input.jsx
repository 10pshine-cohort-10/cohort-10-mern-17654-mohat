import { useId } from "react";
import PropTypes from "prop-types";

/**

 * @param {{ label: string, error?: string, hint?: string, action?: import('react').ReactNode, className?: string }} props
 * @returns {import('react').ReactElement}
 */
const Input = ({
  label,
  error = "",
  hint = "",
  action = null,
  className = "",
  ...rest
}) => {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error || hint;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          {...rest}
          id={id}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={message ? messageId : undefined}
          className={`h-11 w-full rounded-lg border bg-sheet px-3.5 text-ink placeholder:text-graphite ${
            action ? "pr-16" : ""
          } ${error ? "border-danger" : "border-field"}`}
        />
        {action && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-3.5">
            {action}
          </div>
        )}
      </div>
      {message && (
        <p
          id={messageId}
          className={`mt-1.5 text-sm ${error ? "text-danger" : "text-graphite"}`}
        >
          {message}
        </p>
      )}
    </div>
  );
};

Input.propTypes = {
  label: PropTypes.string.isRequired,
  error: PropTypes.string,
  hint: PropTypes.string,
  action: PropTypes.node,
  className: PropTypes.string,
};

export default Input;
