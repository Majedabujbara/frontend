/** Backend: auth/AuthController + logout/LogoutController — /api/auth */
import { request } from "./http";

/** Seeded by the backend (SeedDataInitializer); role names are exact. */
export type Role = "ADMIN" | "EMPLOYEE" | "CUSTOMER";

export interface LoginRequest {
  email: string;
  password: string;
}

/** Also sets the httpOnly `refreshToken` cookie (Path=/api/auth). */
export interface LoginResponse {
  accessToken: string;
  tokenType: "Bearer";
  personId: number;
  fullName: string;
  email: string;
  roleName: Role;
}

/** Customer self-registration. Validation rules live on the backend (RegisterRequest). */
export interface RegisterRequest {
  fullName: string;
  phone: string;
  email: string;
  password: string;
}

export interface RegisterResponse {
  personId: number;
  fullName: string;
  email: string;
  roleName: Role;
}

export interface RefreshResponse {
  accessToken: string;
  tokenType: "Bearer";
}

/** Identity resolved from the access token. The only endpoint exposing cafeteriaId. */
export interface AuthMe {
  userId: number;
  email: string;
  role: Role;
  cafeteriaId: number | null;
}

export const authApi = {
  login: (body: LoginRequest) =>
      request<LoginResponse>("/api/auth/login", { method: "POST", body, auth: false }),

  register: (body: RegisterRequest) =>
      request<RegisterResponse>("/api/auth/register", { method: "POST", body, auth: false }),

  /** Rotates the refresh cookie; must never run concurrently (see auth/session.ts). */
  refresh: () => request<RefreshResponse>("/api/auth/refresh", { method: "POST", auth: false }),

  logout: () => request<{ message: string }>("/api/auth/logout", { method: "POST" }),

  me: (signal?: AbortSignal) => request<AuthMe>("/api/auth/me", { signal }),
};