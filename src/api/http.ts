/**
 * Single HTTP entry point for talking to the Spring backend.
 *
 * Error contract (backend GlobalExceptionHandler.ApiErrorResponse):
 *   { code?: string, message: string, errors?: Record<field, message> }
 * The security entry point returns { status, error, message } for 401,
 * and LogoutController returns { error } on failure; all are normalized into ApiError.
 */

const BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? "";

export class ApiError extends Error {
  /** HTTP status, or 0 when the server could not be reached. */
  readonly status: number;
  /** Error code from backend (e.g. INSUFFICIENT_STOCK, INVALID_ORDER_STATE). */
  readonly code?: string;
  /** Per-field validation messages (400 "Validation failed"). */
  readonly fieldErrors: Readonly<Record<string, string>>;

  constructor(
      status: number,
      message: string,
      fieldErrors: Record<string, string> = {},
      code?: string,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

/** Installed once by the auth session (see src/auth/session.ts). */
export interface AuthHandler {
  getAccessToken(): string | null;
  /** Obtain a new access token, or null if the session cannot be renewed. */
  refreshAccessToken(): Promise<string | null>;
  /** Called when a request is still 401 after a refresh attempt. */
  onSessionExpired(): void;
}

let authHandler: AuthHandler | null = null;

export function setAuthHandler(handler: AuthHandler): void {
  authHandler = handler;
}

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  signal?: AbortSignal;
  /**
   * Attach the bearer token and transparently refresh it on 401.
   * Disable for the public auth endpoints (login, register, refresh).
   */
  auth?: boolean;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { auth = true } = options;
  const response = await send(path, options, auth ? authHandler?.getAccessToken() : null);

  if (response.status === 401 && auth && authHandler) {
    const token = await authHandler.refreshAccessToken();
    if (token) {
      const retried = await send(path, options, token);
      if (retried.status !== 401) return parse<T>(retried);
    }
    authHandler.onSessionExpired();
  }

  return parse<T>(response);
}

async function send(path: string, options: RequestOptions, token: string | null | undefined) {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    return await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      // Required so the httpOnly refresh-token cookie is stored and sent.
      credentials: "include",
      signal: options.signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause;
    throw new ApiError(0, "Cannot reach the server. Check your connection and try again.");
  }
}

async function parse<T>(response: Response): Promise<T> {
  const text = await response.text();
  const payload: unknown = text ? safeJson(text) : undefined;

  if (!response.ok) {
    const body = (payload ?? {}) as {
      code?: string;
      message?: string;
      error?: string;
      errors?: Record<string, string>;
    };
    throw new ApiError(
        response.status,
        body.message ?? body.error ?? `Request failed (${response.status})`,
        body.errors ?? {},
        body.code,
    );
  }

  return payload as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}