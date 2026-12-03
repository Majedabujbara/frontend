import type { Role } from "@/api/auth";

/** Every URL in the app. Import these instead of writing path strings. */
export const paths = {
  root: "/",
  login: "/login",
  register: "/register",
  profile: "/profile",
  admin: {
    overview: "/admin",
    cafeterias: "/admin/cafeterias",
    employees: "/admin/employees",
    customers: "/admin/customers",
    items: "/admin/items",
  },
  employee: {
    cafeteria: "/employee",
  },
  customer: {
    home: "/customer",
  },
} as const;

export function homePathFor(role: Role): string {
  switch (role) {
    case "ADMIN":
      return paths.admin.overview;
    case "EMPLOYEE":
      return paths.employee.cafeteria;
    case "CUSTOMER":
      return paths.customer.home;
  }
}
