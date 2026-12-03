/** Backend: auth/UserController — /api/users */
import type { Role } from "./auth";
import { request } from "./http";

export interface User {
  personId: number;
  fullName: string;
  email: string;
  phone: string;
  roleName: Role;
}

/** The email cannot be changed here: the token identifies the user by email. */
export interface UpdateProfileRequest {
  fullName: string;
  phone: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

/** Admin-only edit of any user. */
export interface EditUserRequest {
  fullName: string;
  phone: string;
  email: string;
}

export const usersApi = {
  getMe: (signal?: AbortSignal) => request<User>("/api/users/me", { signal }),

  updateMe: (body: UpdateProfileRequest) =>
    request<{ message: string; user: User }>("/api/users/me", { method: "PUT", body }),

  changePassword: (body: ChangePasswordRequest) =>
    request<{ message: string }>("/api/users/change-password", { method: "PUT", body }),

  // ADMIN only
  list: (signal?: AbortSignal) => request<User[]>("/api/users", { signal }),
  get: (id: number, signal?: AbortSignal) => request<User>(`/api/users/${id}`, { signal }),
  edit: (id: number, body: EditUserRequest) =>
    request<{ message: string }>(`/api/users/${id}`, { method: "PUT", body }),
  remove: (id: number) => request<void>(`/api/users/${id}`, { method: "DELETE" }),
};
