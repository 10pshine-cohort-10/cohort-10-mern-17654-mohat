import { useAuth } from "../auth/AuthContext.js";
import Button from "../components/Button.jsx";

/**
 * @returns {import('react').ReactElement}
 */
const HomePage = () => {
  const { user, signOut } = useAuth();

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-6 py-12">
      <h1 className="font-serif text-4xl text-ink">Hello, {user?.name}</h1>
      <p className="text-graphite">
        You are signed in as {user?.email}. Your notes will appear here soon.
      </p>
      <Button variant="secondary" onClick={signOut} className="mt-2 self-start">
        Sign out
      </Button>
    </main>
  );
};

export default HomePage;
