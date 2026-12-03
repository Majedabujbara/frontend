import { createBrowserRouter } from "react-router-dom";
import { RequireAuth, RequireGuest, RequireRole, RoleHomeRedirect } from "@/auth/guards";
import { AppLayout } from "@/components/layout/AppLayout";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { cafeteriaRoutes } from "@/components/layout/cafeteria/routes";
import { customerRoutes } from "@/components/layout/customer/routes";
import { employeeRoutes } from "@/components/layout/employee/routes";
import { AdminOverviewPage } from "@/pages/admin/AdminOverviewPage";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";
import { ItemsPage } from "@/pages/ItemsPage";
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
          { path: paths.items, element: <ItemsPage /> },
          ...cafeteriaRoutes,
          // ADMIN only
          {
            element: <RequireRole roles={["ADMIN"]} />,
            children: [{ path: paths.overview, element: <AdminOverviewPage /> }, ...employeeRoutes, ...customerRoutes],
          },
        ],
      },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);
