import { Link } from "react-router-dom";

export function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="mb-4 inline-block text-sm text-muted hover:text-brand">
      ← {children}
    </Link>
  );
}
