import { Link } from "react-router-dom";

/**

 * @returns {import('react').ReactElement}
 */
const NotFoundPage = () => (
  <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 p-6 text-center">
    <h1 className="text-5xl font-semibold text-slate-800">404</h1>
    <p className="text-slate-600">
      The page you are looking for does not exist.
    </p>
    <Link
      to="/"
      className="rounded-md bg-slate-800 px-4 py-2 text-white hover:bg-slate-700"
    >
      Go home
    </Link>
  </main>
);

export default NotFoundPage;
