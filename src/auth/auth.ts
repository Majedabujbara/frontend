import type {
    CurrentUserResponse,
    LoginResponse,
    RefreshResponse,
    Role,
} from "../types/api.ts";

const API_URL = "";
const STORAGE_KEY = "luqmatna_auth";

/** The authenticated user as persisted in browser storage. */
export interface Session {
    id: number | null;
    userId: number | null;
    personId: number | null;
    name: string;
    fullName: string;
    email: string;
    role: Role | null;
    cafeteriaId: number | null;
    token: string;
    accessToken: string;
    remember: boolean;
}

/** Input accepted by {@link saveSession}; derived fields are filled in. */
export type SessionInput = Partial<Omit<Session, "role">> & {
    role?: unknown;
};

/** Claims the backend's `JwtService` puts in an access token. */
interface AccessTokenPayload {
    sub?: string;
    role?: unknown;
    sessionId?: number;
    type?: string;
    exp?: number;
    iat?: number;
}

const ROLES: readonly Role[] = ["ADMIN", "EMPLOYEE", "CUSTOMER"];

function decodeTokenPayload(token: string | null | undefined): AccessTokenPayload | null {
    if (!token) return null;
    try {
        let base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");

        while (base64.length % 4 !== 0) {
            base64 += "=";
        }

        const parsed: unknown = JSON.parse(atob(base64));
        return parsed && typeof parsed === "object"
            ? (parsed as AccessTokenPayload)
            : null;
    } catch {
        return null;
    }
}

/**
 * Normalizes a role value ("ROLE_admin", ["ADMIN"], { authority: "ROLE_ADMIN" }, …)
 * to one of the known roles, or null if it is not recognized.
 */
export function normalizeRole(rawRole: unknown): Role | null {
    if (!rawRole) return null;
    const value: unknown = Array.isArray(rawRole) ? rawRole[0] : rawRole;
    if (typeof value === "object" && value !== null) {
        const obj = value as Record<string, unknown>;
        return normalizeRole(obj.authority || obj.name || obj.role || obj.roleName);
    }
    const role = String(value).replace(/^ROLE_/i, "").trim().toUpperCase();
    return (ROLES as readonly string[]).includes(role) ? (role as Role) : null;
}

export function getDashboardPathByRole(role: unknown): string {
    switch (normalizeRole(role)) {
        case "ADMIN":
            return "/admin/dashboard";
        case "EMPLOYEE":
            return "/employee/dashboard";
        case "CUSTOMER":
            return "/customer/dashboard";
        default:
            return "/";
    }
}

async function fetchCurrentUserProfile(token: string): Promise<CurrentUserResponse | null> {
    try {
        const res = await fetch(`${API_URL}/api/auth/me`, {
            method: "GET",
            headers: { Authorization: `Bearer ${token}` },
            credentials: "include",
        });
        if (!res.ok) return null;
        return (await res.json()) as CurrentUserResponse;
    } catch {
        return null;
    }
}

export async function login(email: string, password: string): Promise<Session> {
    const cleanEmail = String(email || "").trim();
    let response: Response;

    try {
        response = await fetch(`${API_URL}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ email: cleanEmail, password }),
        });
    } catch {
        throw new Error("Cannot reach the server. Please try again.");
    }

    if (!response.ok) {
        const errData = (await response.json().catch(() => null)) as
            | { message?: string }
            | null;
        if (response.status === 401 || response.status === 400) {
            throw new Error(errData?.message || "Incorrect email or password.");
        }
        throw new Error(errData?.message || `Login failed (HTTP ${response.status}).`);
    }

    let data: LoginResponse;
    try {
        data = (await response.json()) as LoginResponse;
    } catch {
        throw new Error("Invalid response from server. Please try again.");
    }

    const token = data?.accessToken;
    if (!token) {
        throw new Error("Authentication token missing in server response.");
    }

    const payload = decodeTokenPayload(token);
    const me = await fetchCurrentUserProfile(token);

    const role =
        normalizeRole(me?.role) ??
        normalizeRole(data.roleName) ??
        normalizeRole(payload?.role);

    if (!role) {
        throw new Error("Login succeeded, but backend did not return a user role.");
    }

    const id = me?.userId ?? data.personId ?? null;
    const name = data.fullName ?? "";
    const resolvedEmail = me?.email ?? data.email ?? payload?.sub ?? cleanEmail;
    const cafeteriaId = role === "EMPLOYEE" ? (me?.cafeteriaId ?? null) : null;

    if (role === "EMPLOYEE" && cafeteriaId == null) {
        throw new Error(
            "Your employee account is not assigned to a cafeteria. Contact an administrator."
        );
    }

    return {
        id,
        userId: id,
        personId: id,
        name,
        fullName: name,
        email: resolvedEmail,
        role,
        cafeteriaId,
        token,
        accessToken: token,
        remember: false,
    };
}

export async function refreshAccessToken(): Promise<string | null> {
    try {
        const response = await fetch(`${API_URL}/api/auth/refresh`, {
            method: "POST",
            credentials: "include",
        });

        if (!response.ok) return null;

        const data = (await response.json().catch(() => null)) as RefreshResponse | null;
        const newToken = data?.accessToken;
        if (!newToken) return null;

        const current = getSession();
        if (current) {
            saveSession(
                { ...current, token: newToken, accessToken: newToken },
                current.remember ?? true
            );
        }

        return newToken;
    } catch {
        return null;
    }
}

export async function logout(): Promise<void> {
    const session = getSession();
    clearSession();

    const requestOptions: RequestInit = {
        method: "POST",
        credentials: "include",
    };

    if (session?.token) {
        requestOptions.headers = { Authorization: `Bearer ${session.token}` };
    }

    try {
        await fetch(`${API_URL}/api/auth/logout`, requestOptions);
    } catch {
        // Session already cleared locally
    }
}

export function saveSession(data: SessionInput, remember = true): void {
    clearSession();

    const token = data.accessToken ?? data.token ?? "";
    const role =
        normalizeRole(data.role) ?? normalizeRole(decodeTokenPayload(token)?.role);
    const id = data.id ?? data.userId ?? data.personId ?? null;
    const name = data.name ?? data.fullName ?? "";
    const cafeteriaId = role === "EMPLOYEE" ? (data.cafeteriaId ?? null) : null;

    const sessionPayload: Session = {
        ...data,
        id,
        userId: id,
        personId: id,
        name,
        fullName: name,
        email: data.email ?? "",
        role,
        cafeteriaId,
        token,
        accessToken: token,
        remember: Boolean(remember),
    };

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionPayload));
    } catch {
        // Ignore storage errors
    }
}

export function getSession(): Session | null {
    try {
        const raw =
            localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY);

        return raw ? (JSON.parse(raw) as Session) : null;
    } catch {
        return null;
    }
}

export function getCurrentUser(): Session | null {
    return getSession();
}

export function getUserRole(): Role | null {
    const session = getSession();
    if (!session) return null;
    return (
        normalizeRole(session.role) ??
        normalizeRole(decodeTokenPayload(session.token)?.role)
    );
}

export function clearSession(): void {
    try {
        sessionStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(STORAGE_KEY);
    } catch {
        // Ignore storage errors
    }
}

function isTokenExpired(token: string): boolean {
    const payload = decodeTokenPayload(token);
    if (!payload || typeof payload.exp !== "number") return false;
    return payload.exp * 1000 <= Date.now();
}

export function isAuthenticated(): boolean {
    const session = getSession();

    if (!session?.token) return false;

    if (isTokenExpired(session.token)) {
        clearSession();
        return false;
    }

    return true;
}
