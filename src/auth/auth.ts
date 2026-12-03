const API_URL = "";
const STORAGE_KEY = "luqmatna_auth";

export type UserRole = "ADMIN" | "EMPLOYEE" | "CUSTOMER";

export interface AuthSession {
    id?: number | string | null;
    userId?: number | string | null;
    personId?: number | string | null;
    name?: string;
    fullName?: string;
    email?: string;
    phone?: string;
    role?: UserRole | string | null;
    cafeteriaId?: number | string | null;
    token?: string;
    accessToken?: string;
    remember?: boolean;
    [key: string]: unknown;
}

interface TokenPayload {
    exp?: number;
    sub?: string;
    userId?: number | string;
    personId?: number | string;
    cafeteriaId?: number | string | null;
    assignedCafeteriaId?: number | string | null;
    role?: unknown;
    roleName?: unknown;
    roles?: unknown;
    authorities?: unknown;
    scope?: unknown;
    [key: string]: unknown;
}

interface CafeteriaObj {
    id?: number | string;
    cafeteriaId?: number | string;
    name?: string;
}

interface AuthResponseData {
    accessToken?: string;
    token?: string;
    jwt?: string;
    personId?: number | string;
    userId?: number | string;
    id?: number | string;
    fullName?: string;
    name?: string;
    email?: string;
    phone?: string;
    role?: unknown;
    roleName?: unknown;
    userRole?: unknown;
    roles?: unknown;
    authorities?: unknown;
    cafeteriaId?: number | string | null;
    assignedCafeteriaId?: number | string | null;
    cafeteria?: CafeteriaObj | null;
    assignedCafeteria?: CafeteriaObj | null;
    message?: string;
    user?: {
        fullName?: string;
        name?: string;
        email?: string;
        phone?: string;
        cafeteriaId?: number | string | null;
        assignedCafeteriaId?: number | string | null;
        cafeteria?: CafeteriaObj | null;
        assignedCafeteria?: CafeteriaObj | null;
        role?: unknown;
        roleName?: unknown;
        roles?: unknown;
    };
    data?: {
        accessToken?: string;
        token?: string;
        role?: unknown;
        cafeteriaId?: number | string | null;
        assignedCafeteriaId?: number | string | null;
        cafeteria?: CafeteriaObj | null;
        user?: {
            role?: unknown;
            cafeteriaId?: number | string | null;
            assignedCafeteriaId?: number | string | null;
            cafeteria?: CafeteriaObj | null;
        };
    };
    [key: string]: unknown;
}

function decodeTokenPayload(token?: string | null): TokenPayload | null {
    if (!token) return null;
    try {
        const parts = token.split(".");
        if (parts.length < 2) return null;

        let base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        while (base64.length % 4 !== 0) {
            base64 += "=";
        }

        return JSON.parse(atob(base64)) as TokenPayload;
    } catch {
        return null;
    }
}

export function normalizeRole(rawRole: unknown): UserRole | null {
    if (!rawRole) return null;
    const value = Array.isArray(rawRole) ? rawRole[0] : rawRole;
    if (typeof value === "object" && value !== null) {
        const obj = value as Record<string, unknown>;
        return normalizeRole(
            obj.authority || obj.name || obj.role || obj.roleName
        );
    }

    const normalized = String(value).replace(/^ROLE_/i, "").trim().toUpperCase();
    if (
        normalized === "ADMIN" ||
        normalized === "EMPLOYEE" ||
        normalized === "CUSTOMER"
    ) {
        return normalized;
    }
    return null;
}

export function extractRoleFromAuthData(
    data: AuthResponseData | TokenPayload | null | undefined,
    token?: string | null
): UserRole | null {
    const directRole =
        data?.role ??
        (data as AuthResponseData | undefined)?.roleName ??
        (data as AuthResponseData | undefined)?.userRole ??
        data?.roles ??
        data?.authorities ??
        (data as AuthResponseData | undefined)?.user?.role ??
        (data as AuthResponseData | undefined)?.user?.roleName ??
        (data as AuthResponseData | undefined)?.user?.roles ??
        (data as AuthResponseData | undefined)?.data?.role ??
        (data as AuthResponseData | undefined)?.data?.user?.role;

    if (directRole) return normalizeRole(directRole);

    const payload = decodeTokenPayload(token);
    if (!payload) return null;

    return normalizeRole(
        payload.role ??
        payload.roleName ??
        payload.roles ??
        payload.authorities ??
        payload.scope
    );
}

function isValidCafId(val: unknown): val is number | string {
    if (val === null || val === undefined || val === "") return false;
    const num = Number(val);
    return !Number.isNaN(num) && num > 0;
}

function extractCafeteriaId(
    me: AuthResponseData | null,
    data: AuthResponseData | null,
    payload: TokenPayload | null
): number | string | null {
    const candidates: unknown[] = [
        me?.cafeteriaId,
        me?.assignedCafeteriaId,
        me?.cafeteria?.cafeteriaId,
        me?.cafeteria?.id,
        me?.assignedCafeteria?.cafeteriaId,
        me?.assignedCafeteria?.id,
        me?.user?.cafeteriaId,
        me?.user?.assignedCafeteriaId,
        me?.user?.cafeteria?.cafeteriaId,
        me?.user?.cafeteria?.id,
        me?.user?.assignedCafeteria?.cafeteriaId,
        me?.user?.assignedCafeteria?.id,
        data?.cafeteriaId,
        data?.assignedCafeteriaId,
        data?.cafeteria?.cafeteriaId,
        data?.cafeteria?.id,
        data?.assignedCafeteria?.cafeteriaId,
        data?.assignedCafeteria?.id,
        data?.user?.cafeteriaId,
        data?.user?.assignedCafeteriaId,
        data?.user?.cafeteria?.cafeteriaId,
        data?.user?.cafeteria?.id,
        data?.data?.cafeteriaId,
        data?.data?.assignedCafeteriaId,
        data?.data?.cafeteria?.cafeteriaId,
        data?.data?.cafeteria?.id,
        data?.data?.user?.cafeteriaId,
        data?.data?.user?.assignedCafeteriaId,
        data?.data?.user?.cafeteria?.cafeteriaId,
        data?.data?.user?.cafeteria?.id,
        payload?.cafeteriaId,
        payload?.assignedCafeteriaId,
    ];

    for (const candidate of candidates) {
        if (isValidCafId(candidate)) {
            return candidate as number | string;
        }
    }

    return null;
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

async function fetchCurrentUserProfile(
    token: string
): Promise<AuthResponseData | null> {
    try {
        const res = await fetch(`${API_URL}/api/users/me`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`,
            },
            credentials: "include",
        });
        if (!res.ok) return null;
        return (await res.json()) as AuthResponseData;
    } catch {
        return null;
    }
}

export async function login(
    email: string,
    password: string
): Promise<AuthSession & { role: UserRole; token: string }> {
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
        const errData = (await response
            .json()
            .catch(() => null)) as AuthResponseData | null;
        if (response.status === 401 || response.status === 400) {
            throw new Error(errData?.message || "Incorrect email or password.");
        }
        throw new Error(
            errData?.message || `Login failed (HTTP ${response.status}).`
        );
    }

    let data: AuthResponseData;
    try {
        data = (await response.json()) as AuthResponseData;
    } catch {
        throw new Error("Invalid response from server. Please try again.");
    }

    const token =
        data?.accessToken ??
        data?.token ??
        data?.jwt ??
        data?.data?.accessToken ??
        data?.data?.token;

    if (!token) {
        throw new Error("Authentication token missing in server response.");
    }

    const payload = decodeTokenPayload(token);
    const me = await fetchCurrentUserProfile(token);

    const role =
        extractRoleFromAuthData(me, token) ??
        extractRoleFromAuthData(data, token);

    if (!role) {
        throw new Error(
            "Login succeeded, but backend did not return a user role."
        );
    }

    const id =
        me?.userId ??
        me?.personId ??
        me?.id ??
        data?.personId ??
        data?.userId ??
        data?.id ??
        payload?.userId ??
        payload?.personId ??
        null;

    const name =
        me?.fullName ??
        me?.name ??
        data?.fullName ??
        data?.name ??
        data?.user?.fullName ??
        data?.user?.name ??
        "";

    const phone =
        me?.phone ??
        data?.phone ??
        data?.user?.phone ??
        "";

    const resolvedEmail =
        me?.email ??
        data?.email ??
        data?.user?.email ??
        payload?.sub ??
        cleanEmail;

    const cafeteriaId =
        role === "EMPLOYEE"
            ? extractCafeteriaId(me, data, payload)
            : null;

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
        phone,
        role,
        cafeteriaId,
        token,
        accessToken: token,
    };
}

export async function refreshAccessToken(): Promise<string | null> {
    try {
        const response = await fetch(`${API_URL}/api/auth/refresh`, {
            method: "POST",
            credentials: "include",
        });

        if (!response.ok) return null;

        const data = (await response
            .json()
            .catch(() => null)) as AuthResponseData | null;
        const newToken = data?.accessToken ?? data?.token;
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

    const headers: Record<string, string> = {};
    if (session?.token) {
        headers.Authorization = `Bearer ${session.token}`;
    }

    const requestOptions: RequestInit = {
        method: "POST",
        credentials: "include",
        headers,
    };

    try {
        await fetch(`${API_URL}/api/auth/logout`, requestOptions);
    } catch {
        // Session already cleared locally
    }
}

export function saveSession(data: AuthSession, remember = true): void {
    clearSession();

    const token = data?.accessToken ?? data?.token;
    const role =
        normalizeRole(data?.role) ?? extractRoleFromAuthData(data, token);
    const id = data?.id ?? data?.userId ?? data?.personId ?? null;
    const name = data?.name ?? data?.fullName ?? "";
    const phone = data?.phone ?? "";
    const cafeteriaId =
        role === "EMPLOYEE" ? (data?.cafeteriaId ?? null) : null;

    const sessionPayload: AuthSession = {
        ...data,
        id,
        userId: id,
        personId: id,
        name,
        fullName: name,
        phone,
        role,
        cafeteriaId,
        token,
        accessToken: token,
        remember: Boolean(remember),
    };

    try {
        const storage = remember ? localStorage : sessionStorage;
        storage.setItem(STORAGE_KEY, JSON.stringify(sessionPayload));
    } catch {
        // Ignore storage errors
    }
}

export function getSession(): AuthSession | null {
    try {
        const raw =
            localStorage.getItem(STORAGE_KEY) ??
            sessionStorage.getItem(STORAGE_KEY);

        return raw ? (JSON.parse(raw) as AuthSession) : null;
    } catch {
        return null;
    }
}

export function getCurrentUser(): AuthSession | null {
    return getSession();
}

export function getUserRole(): UserRole | null {
    const session = getSession();
    if (!session) return null;
    return (
        normalizeRole(session.role) ??
        extractRoleFromAuthData(session, session.token)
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
    try {
        const payload = decodeTokenPayload(token);
        if (!payload || typeof payload.exp !== "number") return false;
        return payload.exp * 1000 <= Date.now();
    } catch {
        return false;
    }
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