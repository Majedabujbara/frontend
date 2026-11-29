import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import {
  isAuthenticated,
  getUserRole,
  getDashboardPathByRole,
  clearSession,
} from "./auth.js";

let forceReAuth = false;

function isBackForwardNavigation() {
  try {
    const navEntry = performance.getEntriesByType("navigation")[0];
    return Boolean(
        navEntry && "type" in navEntry && navEntry.type === "back_forward"
    );
  } catch {
    return false;
  }
}

export function wipeSessionAndRedirect() {
  forceReAuth = true;
  clearSession();
  try {
    localStorage.removeItem("token");
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("user");
    sessionStorage.clear();
  } catch {
    // Ignore storage errors
  }

  if (typeof document !== "undefined" && document.body) {
    document.body.style.visibility = "hidden";
  }

  setTimeout(() => {
    window.location.replace("/");
  }, 0);
}

if (typeof window !== "undefined") {
  if (isBackForwardNavigation()) {
    forceReAuth = true;
    clearSession();
  }

  window.addEventListener("popstate", () => {
    wipeSessionAndRedirect();
  });

  /** @param {PageTransitionEvent} event */
  window.addEventListener("pageshow", (event) => {
    if (event.persisted || isBackForwardNavigation()) {
      wipeSessionAndRedirect();
    }
  });
}

export function ProtectedRoute({ children }) {
  const location = useLocation();
  const blocked = forceReAuth || isBackForwardNavigation() || !isAuthenticated();

  useEffect(() => {
    if (blocked) {
      wipeSessionAndRedirect();
      return;
    }

    const verifySession = () => {
      if (forceReAuth || !isAuthenticated()) {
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

export function RoleRoute({ allowedRoles, children }) {
  const location = useLocation();
  const blocked = forceReAuth || isBackForwardNavigation() || !isAuthenticated();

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

export function PublicRoute({ children }) {
  if (forceReAuth || isBackForwardNavigation()) {
    clearSession();
    return children;
  }

  if (isAuthenticated()) {
    const role = getUserRole();
    return <Navigate to={getDashboardPathByRole(role)} replace />;
  }

  return children;
}