const API_URL = "";
const STORAGE_KEY = "luqmatna_auth";

function decodeTokenPayload(token) {
    try {
        let base64 = token
            .split(".")[1]
            .replace(/-/g, "+")
            .replace(/_/g, "/");

        while (base64.length % 4 !== 0) {
            base64 += "=";
        }

        return JSON.parse(atob(base64));
    } catch {
        return null;
    }
}

export function normalizeRole(rawRole) {
    if (!rawRole) return null;
    const value = Array.isArray(rawRole) ? rawRole[0] : rawRole;
    if (typeof value === "object" && value !== null) {
        return normalizeRole(
            value.authority || value.name || value.role || value.roleName
        );
    }
    return String(value).replace(/^ROLE_/i, "").trim().toUpperCase();
}

export function extractRoleFromAuthData(data, token) {
    const directRole =
        data?.role ??
        data?.roleName ??
        data?.userRole ??
        data?.roles ??
        data?.authorities ??
        data?.user?.role ??
        data?.user?.roleName ??
        data?.user?.roles ??
        data?.data?.role ??
        data?.data?.user?.role;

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

export function getDashboardPathByRole(role) {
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

async function fetchCurrentUserProfile(token) {
    try {
        const res = await fetch(`${API_URL}/api/auth/me`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`,
            },
            credentials: "include",
        });
        if (!res.ok) return null;
        return await res.json();
    } catch {
        return null;
    }
}

export async function login(email, password) {
    const cleanEmail = String(email || "").trim();
    let response;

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
        const errData = await response.json().catch(() => null);
        if (response.status === 401 || response.status === 400) {
            throw new Error(errData?.message || "Incorrect email or password.");
        }
        throw new Error(
            errData?.message || `Login failed (HTTP ${response.status}).`
        );
    }

    let data;
    try {
        data = await response.json();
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
        data?.personId ??
        data?.id ??
        payload?.userId ??
        null;

    const name =
        data?.fullName ??
        data?.name ??
        data?.user?.fullName ??
        data?.user?.name ??
        "";

    const resolvedEmail =
        me?.email ??
        data?.email ??
        data?.user?.email ??
        payload?.sub ??
        cleanEmail;

    const cafeteriaId =
        role === "EMPLOYEE"
            ? (me?.cafeteriaId ??
                data?.cafeteriaId ??
                payload?.cafeteriaId ??
                null)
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
        role,
        cafeteriaId,
        token,
        accessToken: token,
    };
}

export async function refreshAccessToken() {
    try {
        const response = await fetch(`${API_URL}/api/auth/refresh`, {
            method: "POST",
            credentials: "include",
        });

        if (!response.ok) return null;

        const data = await response.json().catch(() => null);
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

export async function logout() {
    const session = getSession();
    clearSession();

    const requestOptions = {
        method: "POST",
        credentials: "include",
    };

    if (session?.token) {
        requestOptions.headers = {
            Authorization: `Bearer ${session.token}`,
        };
    }

    try {
        await fetch(`${API_URL}/api/auth/logout`, requestOptions);
    } catch {
        // Session already cleared locally
    }
}

export function saveSession(data, remember = true) {
    clearSession();

    const token = data?.accessToken ?? data?.token;
    const role =
        normalizeRole(data?.role) ?? extractRoleFromAuthData(data, token);
    const id = data?.id ?? data?.userId ?? data?.personId ?? null;
    const name = data?.name ?? data?.fullName ?? "";
    const cafeteriaId =
        role === "EMPLOYEE" ? (data?.cafeteriaId ?? null) : null;

    const sessionPayload = {
        ...data,
        id,
        userId: id,
        personId: id,
        name,
        fullName: name,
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

export function getSession() {
    try {
        const raw =
            localStorage.getItem(STORAGE_KEY) ??
            sessionStorage.getItem(STORAGE_KEY);

        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function getCurrentUser() {
    return getSession();
}

export function getUserRole() {
    const session = getSession();
    if (!session) return null;
    return (
        normalizeRole(session.role) ??
        extractRoleFromAuthData(session, session.token)
    );
}

export function clearSession() {
    try {
        sessionStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(STORAGE_KEY);
    } catch {
        // Ignore storage errors
    }
}

function isTokenExpired(token) {
    try {
        const payload = decodeTokenPayload(token);
        if (!payload || typeof payload.exp !== "number") return false;
        return payload.exp * 1000 <= Date.now();
    } catch {
        return false;
    }
}

export function isAuthenticated() {
    const session = getSession();

    if (!session?.token) return false;

    if (isTokenExpired(session.token)) {
        clearSession();
        return false;
    }

    return true;
}