/**
 * Access-token lifecycle, independent of React.
 *
 * - The access token lives in memory only (never in storage).
 * - The refresh token is an httpOnly cookie the backend sets on login/refresh;
 *   a page reload restores the session by calling /api/auth/refresh.
 * - The backend rotates the refresh token on every refresh, so concurrent
 *   refresh calls would invalidate each other. All callers share one in-flight
 *   promise (this also covers React StrictMode's double-invoked effects).
 */
import { authApi } from "@/api/auth";
import { setAuthHandler } from "@/api/http";

let accessToken: string | null = null;
let inflightRefresh: Promise<string | null> | null = null;
const expiryListeners = new Set<() => void>();

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function refreshAccessToken(): Promise<string | null> {
  inflightRefresh ??= authApi
      .refresh()
      .then(({ accessToken: token }) => (accessToken = token))
      .catch(() => (accessToken = null))
      .finally(() => (inflightRefresh = null));
  return inflightRefresh;
}

/** Notified when an authenticated request fails even after a refresh. */
export function onSessionExpired(listener: () => void): () => void {
  expiryListeners.add(listener);
  return () => expiryListeners.delete(listener);
}

setAuthHandler({
  getAccessToken: () => accessToken,
  refreshAccessToken,
  onSessionExpired: () => {
    accessToken = null;
    expiryListeners.forEach((listener) => listener());
  },
});