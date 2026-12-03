/** Layout-route guards. The session is always resolved by the time these render. */
import { Navigate, Outlet, useLocation } from "react-router-dom";
import type { Role } from "@/api/auth";
import { homePathFor, paths } from "@/app/paths";
import { useAuth } from "./AuthContext";

/** Signed-in users only; remembers where the user was heading. */
export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to={paths.login} replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** Signed-out users only (login, register). */
export function RequireGuest() {
  const { user } = useAuth();
  if (user) return <Navigate to={homePathFor(user.role)} replace />;
  return <Outlet />;
}

/** Restricts a route branch to roles; others are sent to their own home. */
export function RequireRole({ roles }: { roles: readonly Role[] }) {
  const { user } = useAuth();
  if (!user) return <Navigate to={paths.login} replace />;
  if (!roles.includes(user.role)) return <Navigate to={homePathFor(user.role)} replace />;
  return <Outlet />;
}

/** Index route: send each role to its landing page. */
export function RoleHomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? homePathFor(user.role) : paths.login} replace />;
}
