import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { navigationFor, roleLabels } from "@/app/navigation";
import { paths } from "@/app/paths";
import { useAuth, useCurrentUser } from "@/auth/AuthContext";
import { Button } from "@/components/ui/Button";

/** Signed-in shell: role-based sidebar navigation + page outlet. */
export function AppLayout() {
  const user = useCurrentUser();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      navigate(paths.login, { replace: true });
    }
  }

  function isNavItemActive(to: string): boolean {
    const pathname = location.pathname;
    if (to === "/cafeterias") {
      return pathname === "/cafeterias";
    }
    if (to.endsWith("/menu")) {
      return pathname === to || pathname.endsWith("/menu");
    }
    return pathname === to || pathname.startsWith(`${to}/`);
  }

  return (
      <div className="flex min-h-dvh bg-(--bg)">
        <aside className="flex w-64 shrink-0 flex-col bg-(--sidebar) px-4 py-6 text-(--sidebar-text)">
          <div className="mb-8 flex items-center gap-3 px-2">
            <img
                src="/logo.png"
                alt="Luqmatna"
                className="size-10 shrink-0 rounded-xl bg-white object-contain p-1 shadow-xs"
            />
            {/* spell-checker:disable-next-line */}
            <p className="text-lg font-semibold tracking-tight text-white">Luqmatna</p>
          </div>

          <nav aria-label="Main" className="flex flex-col gap-1.5">
            {navigationFor(user).map((item) => {
              const active = isNavItemActive(item.to);
              return (
                  <NavLink
                      key={item.to}
                      to={item.to}
                      end
                      className={`block rounded-xl px-3.5 py-2.5 text-sm outline-none transition-colors duration-150 ${
                          active
                              ? "bg-(--sidebar-active) font-semibold text-white shadow-xs"
                              : "text-(--sidebar-text) hover:bg-white/10 hover:text-white"
                      }`}
                  >
                    {item.label}
                  </NavLink>
              );
            })}
          </nav>

          <div className="mt-auto flex flex-col gap-3 border-t border-white/15 pt-4">
            <Link
                to={paths.profile}
                className="rounded-xl px-3 py-2 outline-none transition-colors duration-150 hover:bg-white/10"
            >
              <span className="block truncate text-sm font-medium text-white">{user.fullName}</span>
              <span className="block text-xs text-(--sidebar-text)">{roleLabels[user.role]}</span>
            </Link>
            <Button
                variant="secondary"
                onClick={handleLogout}
                disabled={signingOut}
                className="border-white/20 bg-white/10 text-white hover:bg-white/15"
            >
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