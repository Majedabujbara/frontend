import { useEffect, type ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import {
  isAuthenticated,
  getUserRole,
  getDashboardPathByRole,
  clearSession,
} from "./auth.ts";
import type { Role } from "../types/api.ts";
import {
  isBackForwardNavigation,
  isReAuthForced,
  wipeSessionAndRedirect,
} from "./navigationGuard.ts";

interface GuardProps {
  children?: ReactNode;
}

interface RoleRouteProps extends GuardProps {
  allowedRoles: readonly Role[];
}

export function ProtectedRoute({ children }: GuardProps) {
  const location = useLocation();
  const blocked = isReAuthForced() || isBackForwardNavigation() || !isAuthenticated();

  useEffect(() => {
    if (blocked) {
      wipeSessionAndRedirect();
      return;
    }

    const verifySession = () => {
      if (isReAuthForced() || !isAuthenticated()) {
        wipeSessionAndRedirect();
      }
    };

    window.addEventListener("focus", verifySession);
    window.addEventListener("storage", verifySession);
    document.addEventListener("visibilitychange", verifySession);

    return () => {
      window.removeEventListener("focus", verifySession);
      window.removeEventListener("storage", verifySession);
      document.removeEventListener("visibilitychange", verifySession);
    };
  }, [blocked, location.pathname]);

  if (blocked) {
    return null;
  }

  return children ? children : <Outlet />;
}

export function RoleRoute({ allowedRoles, children }: RoleRouteProps) {
  const location = useLocation();
  const blocked = isReAuthForced() || isBackForwardNavigation() || !isAuthenticated();

  useEffect(() => {
    if (blocked) {
      wipeSessionAndRedirect();
    }
  }, [blocked, location.pathname]);

  if (blocked) {
    return null;
  }

  const role = getUserRole();
  if (!role || !allowedRoles.includes(role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children ? children : <Outlet />;
}

export function PublicRoute({ children }: GuardProps) {
  if (isReAuthForced() || isBackForwardNavigation()) {
    clearSession();
    return children;
  }

  if (isAuthenticated()) {
    const role = getUserRole();
    return <Navigate to={getDashboardPathByRole(role)} replace />;
  }

  return children;
}
