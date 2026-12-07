/** Backend: person/Admin/AdminController — /api/admin (ADMIN only) */
import { request } from "./http";
import type { User } from "./users";

export interface Employee {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  roleName: string;
  cafeteriaId: number | null;
  cafeteriaName: string | null;
}

/** Employee emails must end with @emp.com (enforced by the backend). */
export interface CreateEmployeeRequest {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  cafeteriaId: number;
}

export interface UpdateEmployeeRequest {
  fullName: string;
  email: string;
  phone: string;
}

/** Customers are returned as the shared User shape. */
export type Customer = User;

export interface CreateCustomerRequest {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}

export interface UpdateCustomerRequest {
  fullName: string;
  email: string;
  phone: string;
}

export const adminApi = {
  employees: {
    list: (signal?: AbortSignal) => request<Employee[]>("/api/admin/employees", { signal }),
    get: (id: number, signal?: AbortSignal) =>
        request<Employee>(`/api/admin/employees/${id}`, { signal }),
    create: (body: CreateEmployeeRequest) =>
        request<Employee>("/api/admin/employees", { method: "POST", body }),
    update: (id: number, body: UpdateEmployeeRequest) =>
        request<Employee>(`/api/admin/employees/${id}`, { method: "PUT", body }),
    assignCafeteria: (id: number, cafeteriaId: number) =>
        request<Employee>(`/api/admin/employees/${id}/cafeteria`, {
          method: "PUT",
          body: { cafeteriaId },
        }),
    remove: (id: number) => request<void>(`/api/admin/employees/${id}`, { method: "DELETE" }),
  },

  customers: {
    list: (signal?: AbortSignal) => request<Customer[]>("/api/admin/customers", { signal }),
    get: (id: number, signal?: AbortSignal) =>
        request<Customer>(`/api/admin/customers/${id}`, { signal }),
    create: (body: CreateCustomerRequest) =>
        request<Customer>("/api/admin/customers", { method: "POST", body }),
    update: (id: number, body: UpdateCustomerRequest) =>
        request<Customer>(`/api/admin/customers/${id}`, { method: "PUT", body }),
    remove: (id: number) => request<void>(`/api/admin/customers/${id}`, { method: "DELETE" }),
  },
};