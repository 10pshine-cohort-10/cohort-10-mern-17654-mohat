import PropTypes from "prop-types";

/**

 * @param {{ title: string, subtitle: string, footer: import('react').ReactNode, children: import('react').ReactNode }} props
 * @returns {import('react').ReactElement}
 */
const AuthLayout = ({ title, subtitle, footer, children }) => (
  <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-12">
    <h1 className="font-serif text-4xl leading-tight text-ink sm:text-5xl">
      {title}
    </h1>
    <p className="mt-3 text-graphite">{subtitle}</p>
    <div className="mt-8">{children}</div>
    <div className="mt-8 border-t border-rule pt-6 text-center text-sm text-graphite">
      {footer}
    </div>
  </main>
);

AuthLayout.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string.isRequired,
  footer: PropTypes.node.isRequired,
  children: PropTypes.node.isRequired,
};

export default AuthLayout;
