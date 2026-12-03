/**
 * Backend: cafeteria/CafeteriaController — /api/cafeterias
 *
 * Reads are open to every signed-in role, but an EMPLOYEE only ever sees
 * their assigned cafeteria (other ids return 403). Writes are ADMIN only.
 * Deleting a cafeteria also soft-deletes its employees.
 *
 * /api/admin/cafeterias exposes the same reads/delete and is intentionally not mirrored.
 */
import { request } from "./http";

/** The JPA entity is serialised directly. Dates are ISO-8601 LocalDateTime (no zone). */
export interface Cafeteria {
  cafeteriaId: number;
  name: string;
  phone: string;
  createdAt: string;
  deletedAt: string | null;
}

export interface CafeteriaEmployee {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  roleName: string;
}

export interface CafeteriaDetail {
  cafeteriaId: number;
  name: string;
  phone: string;
  createdAt: string;
  employees: CafeteriaEmployee[];
}

/** Same shape for create and update. */
export interface CafeteriaRequest {
  name: string;
  phone: string;
}

export const cafeteriasApi = {
  list: (signal?: AbortSignal) => request<Cafeteria[]>("/api/cafeterias", { signal }),
  get: (id: number, signal?: AbortSignal) =>
    request<CafeteriaDetail>(`/api/cafeterias/${id}`, { signal }),

  // ADMIN only
  create: (body: CafeteriaRequest) =>
    request<Cafeteria>("/api/cafeterias", { method: "POST", body }),
  update: (id: number, body: CafeteriaRequest) =>
    request<Cafeteria>(`/api/cafeterias/${id}`, { method: "PUT", body }),
  remove: (id: number) => request<void>(`/api/cafeterias/${id}`, { method: "DELETE" }),
};
