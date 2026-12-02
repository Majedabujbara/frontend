import {
    getSession,
    clearSession,
    refreshAccessToken,
} from "../auth/auth.ts";

const API_URL = "";

export interface ApiRequestOptions extends RequestInit {
    _retry?: boolean;
}

export interface ApiError extends Error {
    status?: number;
    errors?: unknown[] | Record<string, unknown>;
}

interface ApiErrorPayload {
    message?: string;
    detail?: string;
    errors?: unknown[] | Record<string, unknown>;
}

function extractApiErrorMessage(
    errData: ApiErrorPayload | null,
    fallback: string
): string {
    if (!errData) return fallback;

    const baseMessage = errData.message || errData.detail || fallback;

    if (Array.isArray(errData.errors) && errData.errors.length > 0) {
        const details = errData.errors
            .map((e) =>
                typeof e === "string"
                    ? e
                    : (e as { message?: string } | null)?.message || JSON.stringify(e)
            )
            .join(" | ");
        return `${baseMessage}: ${details}`;
    }

    if (errData.errors && typeof errData.errors === "object") {
        const details = Object.values(errData.errors).filter(Boolean).join(" | ");
        if (details) return `${baseMessage}: ${details}`;
    }

    return baseMessage;
}

export async function apiRequest<T = unknown>(
    endpoint: string,
    options: ApiRequestOptions = {}
): Promise<T> {
    const session = getSession();
    const token = session?.token;

    const { headers: optionHeaders, ...restOptions } = options;

    const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...((optionHeaders as Record<string, string> | undefined) ?? {}),
    };

    let response: Response;
    try {
        response = await fetch(`${API_URL}${endpoint}`, {
            ...restOptions,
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
            return apiRequest<T>(endpoint, {
                ...restOptions,
                _retry: true,
                headers: {
                    ...((optionHeaders as Record<string, string> | undefined) ?? {}),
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
        const errData = (await response
            .json()
            .catch(() => null)) as ApiErrorPayload | null;
        const err: ApiError = new Error(
            extractApiErrorMessage(
                errData,
                "You do not have permission to perform this action."
            )
        );
        err.status = 403;
        throw err;
    }

    if (!response.ok) {
        const errData = (await response
            .json()
            .catch(() => null)) as ApiErrorPayload | null;
        const err: ApiError = new Error(
            extractApiErrorMessage(errData, `Request failed (${response.status})`)
        );
        err.status = response.status;
        err.errors = errData?.errors;
        throw err;
    }

    if (response.status === 204) return null as T;
    return (await response.json().catch(() => null)) as T;
}