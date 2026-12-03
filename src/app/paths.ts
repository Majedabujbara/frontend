import type { Role } from "@/api/auth";

/** Every URL in the app. Import these instead of writing path strings. */
export const paths = {
  root: "/",
  login: "/login",
  register: "/register",
  profile: "/profile",
  overview: "/overview",
  items: "/items",
  cafeterias: "/cafeterias",
  cafeteria: (id: number) => `/cafeterias/${id}`,
  employees: "/employees",
  employee: (id: number) => `/employees/${id}`,
  customers: "/customers",
  customer: (id: number) => `/customers/${id}`,
} as const;

/** Route patterns for parameterised paths (used only by the router). */
export const routePatterns = {
  cafeteria: "/cafeterias/:cafeteriaId",
  employee: "/employees/:employeeId",
  customer: "/customers/:customerId",
} as const;

/** Landing page after sign-in. */
export function homePathFor(user: { role: Role; cafeteriaId: number | null }): string {
  switch (user.role) {
    case "ADMIN":
      return paths.overview;
    case "EMPLOYEE":
      // An employee can only read their assigned cafeteria (CafeteriaService).
      return user.cafeteriaId != null ? paths.cafeteria(user.cafeteriaId) : paths.cafeterias;
    case "CUSTOMER":
      return paths.cafeterias;
  }
}
