import { createBrowserRouter } from "react-router-dom";
import { RequireAuth, RequireGuest, RequireRole, RoleHomeRedirect } from "@/auth/guards";
import { AppLayout } from "@/components/layout/AppLayout";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { AdminOverviewPage } from "@/pages/admin/AdminOverviewPage";
import { CafeteriaPage } from "@/pages/admin/Cafeteria";
import { CustomerPage } from "@/pages/admin/Customer";
import { EmployeePage } from "@/pages/admin/Employee";
import { ItemPage } from "@/pages/admin/Item";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { paths } from "./paths";

export const router = createBrowserRouter([
  {
    element: <RequireGuest />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: paths.login, element: <LoginPage /> },
          { path: paths.register, element: <RegisterPage /> },
        ],
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      { path: paths.root, element: <RoleHomeRedirect /> },
      {
        element: <AppLayout />,
        children: [
          // Every signed-in role
          { path: paths.profile, element: <ProfilePage /> },
          // Read-only for non-admins; management actions are gated inside the page.
          { path: paths.cafeterias, element: <CafeteriaPage /> },
          // ADMIN only
          {
            element: <RequireRole roles={["ADMIN"]} />,
            children: [
              { path: paths.overview, element: <AdminOverviewPage /> },
              { path: paths.employees, element: <EmployeePage /> },
              { path: paths.customers, element: <CustomerPage /> },
              { path: paths.items, element: <ItemPage /> },
            ],
          },
        ],
      },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);
