import { type ReactNode } from "react";
import { Navigate, Outlet } from "react-router-dom";
import {
    clearSession,
    getDashboardPathByRole,
    getUserRole,
    isAuthenticated,
    type UserRole,
} from "./auth.ts";

interface GuardProps {
    children: ReactNode;
}

interface RoleRouteProps {
    allowedRoles: UserRole[];
    children?: ReactNode;
}

export function wipeSessionAndRedirect(): void {
    clearSession();
    if (window.location.pathname !== "/") {
        window.location.replace("/");
    }
}

export function ProtectedRoute({ children }: GuardProps) {
    if (!isAuthenticated()) {
        return <Navigate to="/" replace />;
    }
    return <>{children}</>;
}

export function PublicRoute({ children }: GuardProps) {
    if (isAuthenticated()) {
        const role = getUserRole();
        return <Navigate to={getDashboardPathByRole(role)} replace />;
    }
    return <>{children}</>;
}

export function RoleRoute({ allowedRoles, children }: RoleRouteProps) {
    if (!isAuthenticated()) {
        return <Navigate to="/" replace />;
    }

    const role = getUserRole();
    if (!role || !allowedRoles.includes(role)) {
        return <Navigate to="/unauthorized" replace />;
    }

    return children ? <>{children}</> : <Outlet />;
}