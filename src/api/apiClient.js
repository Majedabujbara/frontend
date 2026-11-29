import {
    getSession,
    clearSession,
    refreshAccessToken,
} from "../auth/auth.js";

const API_URL = "";

function extractApiErrorMessage(errData, fallback) {
    if (!errData) return fallback;

    const baseMessage = errData.message || errData.detail || fallback;

    if (Array.isArray(errData.errors) && errData.errors.length > 0) {
        const details = errData.errors
            .map((e) => (typeof e === "string" ? e : e?.message || JSON.stringify(e)))
            .join(" | ");
        return `${baseMessage}: ${details}`;
    }

    if (errData.errors && typeof errData.errors === "object") {
        const details = Object.values(errData.errors).filter(Boolean).join(" | ");
        if (details) return `${baseMessage}: ${details}`;
    }

    return baseMessage;
}

export async function apiRequest(endpoint, options = {}) {
    const session = getSession();
    const token = session?.token;

    const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
    };

    let response;
    try {
        response = await fetch(`${API_URL}${endpoint}`, {
            ...options,
            credentials: "include",
            headers,
        });
    } catch {
        throw new Error("Cannot reach the server. Please check your connection.");
    }

    if (
        response.status === 401 &&
        !options._retry &&
        !endpoint.startsWith("/api/auth/")
    ) {
        const newToken = await refreshAccessToken();
        if (newToken) {
            return apiRequest(endpoint, {
                ...options,
                _retry: true,
                headers: {
                    ...options.headers,
                    Authorization: `Bearer ${newToken}`,
                },
            });
        }
    }

    if (response.status === 401) {
        clearSession();
        if (window.location.pathname !== "/") {
            window.location.replace("/");
        }
        throw new Error("Session expired. Please sign in again.");
    }

    if (response.status === 403) {
        const errData = await response.json().catch(() => null);
        const err = new Error(
            extractApiErrorMessage(
                errData,
                "You do not have permission to perform this action."
            )
        );
        err.status = 403;
        throw err;
    }

    if (!response.ok) {
        const errData = await response.json().catch(() => null);
        const err = new Error(
            extractApiErrorMessage(errData, `Request failed (${response.status})`)
        );
        err.status = response.status;
        err.errors = errData?.errors;
        throw err;
    }

    if (response.status === 204) return null;
    return response.json().catch(() => null);
}