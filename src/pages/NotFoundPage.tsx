import { Link } from "react-router-dom";
import { paths } from "@/app/paths";

export function NotFoundPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 text-center">
      <div>
        <p className="text-sm font-medium text-brand">404</p>
        <h1 className="mt-2 text-2xl font-semibold">Page not found</h1>
        <Link to={paths.root} className="mt-6 inline-block text-sm font-medium text-brand hover:underline">
          Go to your home page
        </Link>
      </div>
    </main>
  );
}
