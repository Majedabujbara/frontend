import { createContext, useContext } from "react";
import type { Role } from "@/api/auth";

/** Merged from GET /api/users/me (profile) and GET /api/auth/me (cafeteriaId). */
export interface CurrentUser {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  /** Set only for employees assigned to a cafeteria. */
  cafeteriaId: number | null;
}

export interface AuthContextValue {
  /** Null when signed out. The provider renders nothing until the session is resolved. */
  user: CurrentUser | null;
  login(email: string, password: string): Promise<CurrentUser>;
  logout(): Promise<void>;
  /** Re-read the profile after the user edits it. */
  reloadUser(): Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>.");
  return value;
}

/** For screens that are only reachable behind <RequireAuth>. */
export function useCurrentUser(): CurrentUser {
  const { user } = useAuth();
  if (!user) throw new Error("useCurrentUser called outside an authenticated route.");
  return user;
}
