import type { Role } from "@/api/auth";
import type { CurrentUser } from "@/auth/AuthContext";
import { paths } from "./paths";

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
        { label: "History", to: paths.adminHistory },
      ];
    case "EMPLOYEE":
      return [
        { label: "My cafeteria", to: paths.cafeterias },
        ...(user.cafeteriaId != null
            ? [
              { label: "Orders", to: paths.employeeOrders },
              { label: "Receipts", to: paths.employeeReceipts },
              { label: "Inventory", to: paths.inventory },
              { label: "Stock History", to: paths.employeeStockHistory },
              { label: "Menu", to: paths.cafeteriaMenu(user.cafeteriaId) },
            ]
            : [{ label: "Stock History", to: paths.employeeStockHistory }]),
        { label: "History", to: paths.adminHistory },
      ];
    case "CUSTOMER":
      return [
        { label: "Cafeterias", to: paths.cafeterias },
        { label: "My Orders", to: paths.customerOrders },
        { label: "My Receipts", to: paths.customerReceipts },
        { label: "History", to: paths.customerHistory },
      ];
  }
}

export const roleLabels: Record<Role, string> = {
  ADMIN: "Administrator",
  EMPLOYEE: "Cafeteria staff",
  CUSTOMER: "Customer",
};