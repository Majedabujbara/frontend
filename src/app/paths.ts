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
  /** EMPLOYEE: stock of the employee's own cafeteria. */
  inventory: "/inventory",
  /** EMPLOYEE: stock replenishment history. */
  employeeStockHistory: "/employee/stock-history",
  /** CUSTOMER: the customer's own orders and receipts. */
  myOrders: "/my-orders",
  myReceipts: "/my-receipts",
  /** EMPLOYEE: orders and receipts of the employee's own cafeteria. */
  employeeOrders: "/orders",
  employeeReceipts: "/receipts",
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
      return user.cafeteriaId != null ? paths.cafeteria(user.cafeteriaId) : paths.cafeterias;
    case "CUSTOMER":
      return paths.cafeterias;
  }
}