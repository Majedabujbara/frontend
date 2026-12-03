import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { navigationByRole, roleLabels } from "@/app/navigation";
import { paths } from "@/app/paths";
import { useAuth, useCurrentUser } from "@/auth/AuthContext";
import { Button } from "@/components/ui/Button";

/** Signed-in shell: role-based sidebar navigation + page outlet. */
export function AppLayout() {
  const user = useCurrentUser();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      navigate(paths.login, { replace: true });
    }
  }

  return (
    <div className="flex min-h-dvh">
      <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-white px-4 py-6">
        <p className="mb-8 px-3 text-lg font-semibold text-brand">Luqmatna</p>

        <nav aria-label="Main" className="flex flex-col gap-1">
          {navigationByRole[user.role].map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive ? "bg-sand font-medium text-brand-dark" : "text-muted hover:bg-field hover:text-ink"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-3 border-t border-line pt-4">
          <Link to={paths.profile} className="rounded-lg px-3 py-2 hover:bg-field">
            <span className="block truncate text-sm font-medium">{user.fullName}</span>
            <span className="block text-xs text-muted">{roleLabels[user.role]}</span>
          </Link>
          <Button variant="secondary" onClick={handleLogout} disabled={signingOut}>
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
