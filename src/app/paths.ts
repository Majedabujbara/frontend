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
  employees: "/employees",
  customers: "/customers",
  adminHistory: "/history",
  customerHistory: "/my-history",
  /** CUSTOMER: customer's own orders and receipts. */
  customerOrders: "/my-orders",
  /** CUSTOMER: every receipt issued for the customer's paid orders. */
  customerReceipts: "/my-receipts",
  /** EMPLOYEE: stock of the employee's own cafeteria. */
  inventory: "/inventory",
  /** EMPLOYEE: stock replenishment history. */
  employeeStockHistory: "/employee/stock-history",
  /** EMPLOYEE: cafeteria orders management. */
  employeeOrders: "/employee/orders",
  /** EMPLOYEE: cafeteria issued receipts. */
  employeeReceipts: "/employee/receipts",
  cafeteriaMenu: (cafeteriaId: number) => `/cafeterias/${cafeteriaId}/menu`,
  /** A record's details open as a dialog on its list page (?view=<id>). */
  cafeteria: (id: number) => `/cafeterias?view=${id}`,
  customer: (id: number) => `/customers?view=${id}`,
  /** Employees list filtered to one cafeteria; "New employee" preselects it. */
  employeesOf: (cafeteriaId: number) => `/employees?cafeteria=${cafeteriaId}`,
} as const;

/** Landing page after sign-in. */
export function homePathFor(user: { role: Role; cafeteriaId: number | null }): string {
  switch (user.role) {
    case "ADMIN":
      return paths.overview;
    case "EMPLOYEE":
      return user.cafeteriaId != null ? paths.employeeOrders : paths.cafeterias;
    case "CUSTOMER":
      return paths.cafeterias;
  }
}