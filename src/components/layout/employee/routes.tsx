import type { RouteObject } from "react-router-dom";
import { paths, routePatterns } from "@/app/paths";
import { EmployeeDetailView } from "./EmployeeDetailView";
import { EmployeeListView } from "./EmployeeListView";

/** ADMIN only (mounted under RequireRole). Employees see their cafeteria via the cafeteria area. */
export const employeeRoutes: RouteObject[] = [
  { path: paths.employees, element: <EmployeeListView /> },
  { path: routePatterns.employee, element: <EmployeeDetailView /> },
];
