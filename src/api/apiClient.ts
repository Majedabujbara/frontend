import { getSession, clearSession, refreshAccessToken } from "../auth/auth.ts";
import type { ApiErrorResponse } from "../types/api.ts";

const API_URL = "";

/** Error thrown for any non-2xx backend response. */
export class ApiError extends Error {
    readonly status: number;
    readonly errors: ApiErrorResponse["errors"];

    constructor(message: string, status: number, errors?: ApiErrorResponse["errors"]) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.errors = errors ?? null;
    }
}

export interface ApiRequestOptions extends Omit<RequestInit, "headers"> {
    headers?: Record<string, string>;
    /** Internal: set on the single retry after a token refresh. */
    _retry?: boolean;
}

/** Shape tolerated when reading error bodies (backend `ApiErrorResponse` or Spring's default error body). */
interface ErrorBody {
    message?: string;
    detail?: string;
    error?: string;
    errors?: unknown;
}

export function extractApiErrorMessage(errData: ErrorBody | null, fallback: string): string {
    if (!errData) return fallback;

    const baseMessage = errData.message || errData.detail || fallback;

    if (Array.isArray(errData.errors) && errData.errors.length > 0) {
        const details = errData.errors
            .map((e: unknown) =>
                typeof e === "string"
                    ? e
                    : (e as { message?: string } | null)?.message || JSON.stringify(e)
            )
            .join(" | ");
        return `${baseMessage}: ${details}`;
    }

    if (errData.errors && typeof errData.errors === "object") {
        const details = Object.values(errData.errors as Record<string, unknown>)
            .filter(Boolean)
            .join(" | ");
        if (details) return `${baseMessage}: ${details}`;
    }

    return baseMessage;
}

/** Message to display for an unknown thrown value. */
export function getErrorMessage(err: unknown): string {
    return err instanceof Error ? err.message : String(err);
}

async function readErrorBody(response: Response): Promise<ErrorBody | null> {
    return (await response.json().catch(() => null)) as ErrorBody | null;
}

export async function apiRequest<T>(
    endpoint: string,
    options: ApiRequestOptions = {}
): Promise<T> {
    const { _retry, headers: extraHeaders, ...fetchOptions } = options;
    const token = getSession()?.token;

    const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...extraHeaders,
    };

    let response: Response;
    try {
        response = await fetch(`${API_URL}${endpoint}`, {
            ...fetchOptions,
            credentials: "include",
            headers,
        });
    } catch {
        throw new Error("Cannot reach the server. Please check your connection.");
    }

    if (response.status === 401 && !_retry && !endpoint.startsWith("/api/auth/")) {
        const newToken = await refreshAccessToken();
        if (newToken) {
            return apiRequest<T>(endpoint, {
                ...options,
                _retry: true,
                headers: {
                    ...extraHeaders,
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
        throw new ApiError("Session expired. Please sign in again.", 401);
    }

    if (response.status === 403) {
        const errData = await readErrorBody(response);
        throw new ApiError(
            extractApiErrorMessage(
                errData,
                "You do not have permission to perform this action."
            ),
            403
        );
    }

    if (!response.ok) {
        const errData = await readErrorBody(response);
        throw new ApiError(
            extractApiErrorMessage(errData, `Request failed (${response.status})`),
            response.status,
            errData?.errors as ApiErrorResponse["errors"]
        );
    }

    if (response.status === 204) return null as T;
    return response.json().catch(() => null) as Promise<T>;
}
