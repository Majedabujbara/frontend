import { createBrowserRouter } from "react-router-dom";
import { RequireAuth, RequireGuest, RequireRole, RoleHomeRedirect } from "@/auth/guards";
import { AppLayout } from "@/components/layout/AppLayout";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { AdminOverviewPage } from "@/pages/admin/AdminOverviewPage";
import { CafeteriasPage } from "@/pages/admin/CafeteriasPage";
import { CustomersPage } from "@/pages/admin/CustomersPage";
import { EmployeesPage } from "@/pages/admin/EmployeesPage";
import { ItemsPage } from "@/pages/admin/ItemsPage";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";
import { CustomerHomePage } from "@/pages/customer/CustomerHomePage";
import { MyCafeteriaPage } from "@/pages/employee/MyCafeteriaPage";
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
          { path: paths.profile, element: <ProfilePage /> },
          {
            element: <RequireRole roles={["ADMIN"]} />,
            children: [
              { path: paths.admin.overview, element: <AdminOverviewPage /> },
              { path: paths.admin.cafeterias, element: <CafeteriasPage /> },
              { path: paths.admin.employees, element: <EmployeesPage /> },
              { path: paths.admin.customers, element: <CustomersPage /> },
              { path: paths.admin.items, element: <ItemsPage /> },
            ],
          },
          {
            element: <RequireRole roles={["EMPLOYEE"]} />,
            children: [{ path: paths.employee.cafeteria, element: <MyCafeteriaPage /> }],
          },
          {
            element: <RequireRole roles={["CUSTOMER"]} />,
            children: [{ path: paths.customer.home, element: <CustomerHomePage /> }],
          },
        ],
      },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);
