import type { Role } from "@/api/auth";
import { paths } from "./paths";

export interface NavItem {
  label: string;
  to: string;
  /** Match the path exactly (for section index routes). */
  end?: boolean;
}

export const navigationByRole: Record<Role, NavItem[]> = {
  ADMIN: [
    { label: "Overview", to: paths.admin.overview, end: true },
    { label: "Cafeterias", to: paths.admin.cafeterias },
    { label: "Employees", to: paths.admin.employees },
    { label: "Customers", to: paths.admin.customers },
    { label: "Items", to: paths.admin.items },
  ],
  EMPLOYEE: [{ label: "My cafeteria", to: paths.employee.cafeteria }],
  CUSTOMER: [{ label: "Home", to: paths.customer.home }],
};

export const roleLabels: Record<Role, string> = {
  ADMIN: "Administrator",
  EMPLOYEE: "Cafeteria staff",
  CUSTOMER: "Customer",
};
