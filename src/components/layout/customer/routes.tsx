import type { RouteObject } from "react-router-dom";
import { paths, routePatterns } from "@/app/paths";
import { CustomerDetailView } from "./CustomerDetailView";
import { CustomerListView } from "./CustomerListView";

/** ADMIN only (mounted under RequireRole). Customers manage themselves via the profile page. */
export const customerRoutes: RouteObject[] = [
  { path: paths.customers, element: <CustomerListView /> },
  { path: routePatterns.customer, element: <CustomerDetailView /> },
];
