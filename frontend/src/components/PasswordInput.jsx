import { useState } from "react";
import PropTypes from "prop-types";
import Input from "./Input.jsx";

/**

 * @param {{ label: string, error?: string, hint?: string, className?: string }} props
 * @returns {import('react').ReactElement}
 */
const PasswordInput = (props) => {
  const [visible, setVisible] = useState(false);

  return (
    <Input
      {...props}
      type={visible ? "text" : "password"}
      action={
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={`${visible ? "Hide" : "Show"} password`}
          className="text-sm font-medium text-forest hover:text-ink"
        >
          {visible ? "Hide" : "Show"}
        </button>
      }
    />
  );
};

PasswordInput.propTypes = {
  label: PropTypes.string.isRequired,
  error: PropTypes.string,
  hint: PropTypes.string,
  className: PropTypes.string,
};

export default PasswordInput;
