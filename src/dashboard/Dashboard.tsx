import { useEffect } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
    logout as signOut,
    getCurrentUser,
    getUserRole,
    isAuthenticated,
    type UserRole,
} from "../auth/auth.ts";
import { wipeSessionAndRedirect } from "../auth/RouteGuards.tsx";
import "./dashboard.css";

type IconName = "home" | "cafeteria" | "users" | "products";

interface NavItem {
    label: string;
    path: string;
    icon: IconName;
}

function Icon({ name }: { name: IconName }) {
    const props = {
        width: 18,
        height: 18,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 1.8,
        strokeLinecap: "round" as const,
        strokeLinejoin: "round" as const,
        "aria-hidden": true,
    };

    if (name === "home") {
        return (
            <svg {...props}>
                <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z" />
            </svg>
        );
    }

    if (name === "cafeteria") {
        return (
            <svg {...props}>
                <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                <line x1="6" y1="2" x2="6" y2="4" />
                <line x1="10" y1="2" x2="10" y2="4" />
                <line x1="14" y1="2" x2="14" y2="4" />
            </svg>
        );
    }

    if (name === "products") {
        return (
            <svg {...props}>
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                <line x1="12" y1="22.08" x2="12" y2="12" />
            </svg>
        );
    }

    return (
        <svg {...props}>
            <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="10" cy="7" r="4" />
            <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
    );
}

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
    ADMIN: [
        { label: "Overview", path: "/admin/dashboard", icon: "home" },
        { label: "Cafeterias", path: "/admin/cafeterias", icon: "cafeteria" },
        { label: "Employees", path: "/admin/employees", icon: "users" },
        { label: "Customers", path: "/admin/customers", icon: "users" },
        { label: "Products", path: "/admin/items", icon: "products" },
    ],
    EMPLOYEE: [
        { label: "My Cafeteria", path: "/employee/dashboard", icon: "cafeteria" },
    ],
    CUSTOMER: [
        { label: "Cafeterias", path: "/customer/dashboard", icon: "cafeteria" },
    ],
};

const ROLE_TITLES: Record<UserRole, string> = {
    ADMIN: "Administrator",
    EMPLOYEE: "Cafeteria Staff",
    CUSTOMER: "Customer",
};

function normalizeRole(rawRole: unknown): UserRole {
    if (rawRole === "ADMIN" || rawRole === "EMPLOYEE" || rawRole === "CUSTOMER") {
        return rawRole;
    }
    return "CUSTOMER";
}

export default function Dashboard() {
    const location = useLocation();
    const navigate = useNavigate();
    const user = getCurrentUser();
    const role: UserRole = normalizeRole(getUserRole());

    useEffect(() => {
        if (!isAuthenticated()) {
            wipeSessionAndRedirect();
            return;
        }

        const handlePageShow = (event: PageTransitionEvent) => {
            if (event.persisted || !isAuthenticated()) {
                wipeSessionAndRedirect();
            }
        };

        window.addEventListener("pageshow", handlePageShow);
        return () => window.removeEventListener("pageshow", handlePageShow);
    }, [location.pathname]);

    if (!isAuthenticated()) {
        return null;
    }

    const navItems = NAV_BY_ROLE[role];
    const activeNav = navItems.find((item) =>
        location.pathname.startsWith(item.path)
    );
    const currentLabel =
        activeNav?.label || (location.pathname === "/profile" ? "Profile" : "Home");

    const displayName: string =
        user?.name || user?.fullName || user?.email?.split("@")[0] || "User";
    const initials: string = displayName.trim().slice(0, 2).toUpperCase();

    async function handleLogout(): Promise<void> {
        await signOut();
        wipeSessionAndRedirect();
    }

    return (
        <div className="dashboard-shell">
            <aside className="dashboard-sidebar">
                <div className="dashboard-brand">
                    <span className="dashboard-brand-icon">☕</span>
                    <span>Luqmatna</span>
                </div>

                <p className="dashboard-nav-label">MENU</p>

                <nav className="dashboard-nav" aria-label="Main navigation">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            style={{ textDecoration: "none" }}
                            className={({ isActive }) =>
                                `dashboard-nav-item ${isActive ? "is-active" : ""}`
                            }
                        >
                            <Icon name={item.icon} />
                            {item.label}
                        </NavLink>
                    ))}
                </nav>

                <div className="dashboard-sidebar-bottom">
                    <div className="dashboard-help">
                        <strong>Need a hand?</strong>
                        <span>
                            {role === "ADMIN"
                                ? "Manage university cafeterias, staff, customers, and products."
                                : role === "EMPLOYEE"
                                    ? "View details for your assigned cafeteria."
                                    : "Browse available campus cafeterias."}
                        </span>
                    </div>

                    <div
                        className="dashboard-profile"
                        onClick={() => navigate("/profile")}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                navigate("/profile");
                            }
                        }}
                        role="button"
                        tabIndex={0}
                        title="Open profile"
                        style={{ cursor: "pointer" }}
                    >
                        <span className="dashboard-avatar">{initials}</span>
                        <span>
                            <strong>{displayName}</strong>
                            <small>{ROLE_TITLES[role]}</small>
                        </span>
                    </div>
                </div>
            </aside>

            <main className="dashboard-main">
                <header className="dashboard-topbar">
                    <div className="dashboard-breadcrumb">
                        Dashboard <span>/</span>{" "}
                        <strong>{currentLabel}</strong>
                    </div>

                    <div className="dashboard-topbar-actions">
                        <button
                            type="button"
                            className="dashboard-secondary dashboard-logout-btn"
                            onClick={handleLogout}
                        >
                            Log out
                        </button>
                        <div
                            className="dashboard-admin-avatar"
                            title="Open profile"
                            onClick={() => navigate("/profile")}
                            style={{ cursor: "pointer" }}
                        >
                            {initials}
                        </div>
                    </div>
                </header>

                <Outlet />
            </main>
        </div>
    );
}