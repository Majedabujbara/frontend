/**
 * What each role may do in the UI. Every rule mirrors a backend restriction;
 * the backend still enforces them, these only decide what the UI offers.
 */
import type { Role } from "@/api/auth";

export const permissions = {
  /** POST/PUT/DELETE /api/cafeterias → hasRole('ADMIN') (SecurityConfig + CafeteriaController). */
  manageCafeterias: (role: Role) => role === "ADMIN",
  /** /api/admin/** → hasRole('ADMIN') (AdminController). */
  manageEmployees: (role: Role) => role === "ADMIN",
  /** /api/admin/** → hasRole('ADMIN') (AdminController). */
  manageCustomers: (role: Role) => role === "ADMIN",
};
