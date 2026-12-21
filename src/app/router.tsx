import { createBrowserRouter } from "react-router-dom";
import { RequireAuth, RequireGuest, RequireRole, RoleHomeRedirect } from "@/auth/guards";
import { AppLayout } from "@/components/layout/AppLayout";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { CartProvider } from "@/features/cart/CartContext";
import { AdminHistoryPage } from "@/pages/admin/AdminHistoryPage";
import { AdminOverviewPage } from "@/pages/admin/AdminOverviewPage";
import { CafeteriaPage } from "@/pages/admin/Cafeteria";
import { CustomerPage } from "@/pages/admin/Customer";
import { EmployeePage } from "@/pages/admin/Employee";
import { ItemPage } from "@/pages/admin/Item";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";
import { CafeteriaMenuPage } from "@/pages/customer/CafeteriaMenuPage";
import { CustomerHistoryPage } from "@/pages/customer/CustomerHistoryPage";
import { CustomerOrdersPage } from "@/pages/customer/CustomerOrdersPage";
import { CustomerReceiptsPage } from "@/pages/customer/CustomerReceiptsPage";
import { EmployeeOrdersPage } from "@/pages/employee/EmployeeOrdersPage";
import { EmployeeReceiptsPage } from "@/pages/employee/EmployeeReceiptsPage";
import { EmployeeStockHistoryPage } from "@/pages/employee/EmployeeStockHistoryPage";
import { InventoryPage } from "@/pages/employee/InventoryPage";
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
        element: (
          <CartProvider>
            <AppLayout />
          </CartProvider>
        ),
        children: [
          // Every signed-in role
          { path: paths.profile, element: <ProfilePage /> },
          { path: paths.cafeterias, element: <CafeteriaPage /> },
          {
            path: paths.cafeteriaMenu(":cafeteriaId" as unknown as number),
            element: <CafeteriaMenuPage />,
          },

          // EMPLOYEE routes
          {
            element: <RequireRole roles={["EMPLOYEE"]} />,
            children: [
              { path: paths.employeeOrders, element: <EmployeeOrdersPage /> },
              { path: paths.employeeReceipts, element: <EmployeeReceiptsPage /> },
              { path: paths.inventory, element: <InventoryPage /> },
              { path: paths.employeeStockHistory, element: <EmployeeStockHistoryPage /> },
            ],
          },

          // CUSTOMER routes
          {
            element: <RequireRole roles={["CUSTOMER"]} />,
            children: [
              { path: paths.customerOrders, element: <CustomerOrdersPage /> },
              { path: paths.customerReceipts, element: <CustomerReceiptsPage /> },
              { path: paths.customerHistory, element: <CustomerHistoryPage /> },
            ],
          },

          // Shared history
          {
            element: <RequireRole roles={["ADMIN", "EMPLOYEE"]} />,
            children: [{ path: paths.adminHistory, element: <AdminHistoryPage /> }],
          },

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