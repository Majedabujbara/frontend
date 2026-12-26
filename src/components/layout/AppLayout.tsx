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
      <div className="flex min-h-dvh w-full bg-(--bg)">
        <aside className="sticky top-0 flex h-dvh w-64 shrink-0 flex-col bg-(--sidebar) px-4 py-6 text-(--sidebar-text)">
          <div className="mb-6 flex shrink-0 items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 shadow-xs">
            <img
                src="/logo.png"
                alt="Luqmatna"
                className="size-10 shrink-0 rounded-xl bg-white object-contain p-1 shadow-xs"
            />
            <div className="min-w-0">
              {/* spell-checker:disable-next-line */}
              <p className="truncate text-base font-bold tracking-tight text-white">Luqmatna</p>
              <p className="truncate text-[11px] font-medium text-(--sidebar-text)/85">
                Campus Dining
              </p>
            </div>
          </div>

          <p className="mb-2 px-3.5 text-[11px] font-semibold tracking-wider text-(--sidebar-text)/70 uppercase">
            Navigation
          </p>

          <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5">
            {navigationFor(user).map((item) => {
              const active = isNavItemActive(item.to);
              return (
                  <NavLink
                      key={item.to}
                      to={item.to}
                      end
                      className={`group flex shrink-0 items-center justify-between rounded-xl px-3.5 py-2.5 text-sm outline-none transition-all duration-150 ${
                          active
                              ? "bg-(--sidebar-active) font-semibold text-white shadow-xs ring-1 ring-white/20"
                              : "text-(--sidebar-text) hover:bg-white/10 hover:text-white"
                      }`}
                  >
                    <span className="truncate">{item.label}</span>
                    <span
                        className={`size-2 rounded-full transition-opacity ${
                            active
                                ? "bg-(--primary) opacity-100"
                                : "bg-white/50 opacity-0 group-hover:opacity-100"
                        }`}
                    />
                  </NavLink>
              );
            })}
          </nav>

          <div className="mt-4 flex shrink-0 flex-col gap-3 border-t border-white/15 bg-(--sidebar)/60 pt-4">
            <Link
                to={paths.profile}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 outline-none transition-all duration-150 hover:border-white/20 hover:bg-white/10"
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-(--primary) text-xs font-bold text-white shadow-xs">
                {user.fullName?.trim()?.charAt(0)?.toUpperCase() || "U"}
              </div>
              <div className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-white">
                  {user.fullName}
                </span>
                <span className="block truncate text-xs text-(--sidebar-text)/85">
                  {roleLabels[user.role]}
                </span>
              </div>
            </Link>

            <Button
                variant="secondary"
                onClick={handleLogout}
                disabled={signingOut}
                className="w-full border-white/20 bg-white/10 text-white hover:border-(--primary) hover:bg-(--primary) hover:text-white"
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </Button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 overflow-x-hidden px-8 py-8">
          <div key={`${location.pathname}${location.search}`} className="page-transition">
            <Outlet />
          </div>
        </main>
      </div>
  );
}