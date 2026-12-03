import type { Role } from "@/api/auth";
import type { CurrentUser } from "@/auth/AuthContext";
import { homePathFor, paths } from "./paths";

export interface NavItem {
  label: string;
  to: string;
}

export function navigationFor(user: CurrentUser): NavItem[] {
  switch (user.role) {
    case "ADMIN":
      return [
        { label: "Overview", to: paths.overview },
        { label: "Cafeterias", to: paths.cafeterias },
        { label: "Employees", to: paths.employees },
        { label: "Customers", to: paths.customers },
        { label: "Items", to: paths.items },
      ];
    case "EMPLOYEE":
      return [
        { label: "My cafeteria", to: homePathFor(user) },
        { label: "Menu", to: paths.items },
      ];
    case "CUSTOMER":
      return [
        { label: "Cafeterias", to: paths.cafeterias },
        { label: "Menu", to: paths.items },
      ];
  }
}

export const roleLabels: Record<Role, string> = {
  ADMIN: "Administrator",
  EMPLOYEE: "Cafeteria staff",
  CUSTOMER: "Customer",
};
