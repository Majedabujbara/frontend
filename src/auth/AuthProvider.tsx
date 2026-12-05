import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { authApi } from "@/api/auth";
import { usersApi } from "@/api/users";
import { FullPageSpinner } from "@/components/ui/Spinner";
import { AuthContext, type AuthContextValue, type CurrentUser } from "./AuthContext";
import { onSessionExpired, refreshAccessToken, setAccessToken } from "./session";

type SessionState = { status: "resolving" } | { status: "ready"; user: CurrentUser | null };

async function fetchCurrentUser(): Promise<CurrentUser> {
  const [profile, identity] = await Promise.all([usersApi.getMe(), authApi.me()]);
  return {
    id: profile.personId,
    fullName: profile.fullName,
    email: profile.email,
    phone: profile.phone,
    role: identity.role,
    cafeteriaId: identity.cafeteriaId,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "resolving" });

  // Restore the session from the refresh cookie on first load.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await refreshAccessToken();
        const user = token ? await fetchCurrentUser().catch(() => null) : null;
        if (!cancelled) setState({ status: "ready", user });
      } catch {
        if (!cancelled) setState({ status: "ready", user: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => onSessionExpired(() => setState({ status: "ready", user: null })), []);

  const login = useCallback(async (email: string, password: string) => {
    const { accessToken } = await authApi.login({ email, password });
    setAccessToken(accessToken);
    const user = await fetchCurrentUser();
    setState({ status: "ready", user });
    return user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setAccessToken(null);
      setState({ status: "ready", user: null });
    }
  }, []);

  const reloadUser = useCallback(async () => {
    const user = await fetchCurrentUser();
    setState({ status: "ready", user });
  }, []);

  const value = useMemo<AuthContextValue>(
      () => ({
        user: state.status === "ready" ? state.user : null,
        login,
        logout,
        reloadUser,
      }),
      [state, login, logout, reloadUser],
  );

  if (state.status === "resolving") return <FullPageSpinner />;

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}