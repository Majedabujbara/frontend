import { Navigate, Route, Routes } from "react-router-dom";
import Login from "./login/login.tsx";
import Registration from "./registration/registration.tsx";
import Dashboard from "./dashboard/Dashboard.tsx";
import Profile from "./dashboard/Profile.tsx";
import UnauthorizedPage from "./dashboard/UnauthorizedPage.tsx";
import AdminDashboard from "./dashboard/admin/AdminDashboard.tsx";
import CafeteriaManagement from "./dashboard/admin/CafeteriaManagement.tsx";
import EmployeeAssignments from "./dashboard/admin/EmployeeAssignments.tsx";
import CustomerManagement from "./dashboard/admin/CustomerManagement.tsx";
import ItemManagement from "./dashboard/admin/ItemManagement.tsx";
import EmployeeDashboard from "./dashboard/employee/EmployeeDashboard.tsx";
import CustomerDashboard from "./dashboard/customer/CustomerDashboard.tsx";
import {
    ProtectedRoute,
    PublicRoute,
    RoleRoute,
} from "./auth/RouteGuards.tsx";
import { getUserRole, getDashboardPathByRole } from "./auth/auth.ts";

function DashboardRedirect() {
    const role = getUserRole();
    return <Navigate to={getDashboardPathByRole(role)} replace />;
}

export default function App() {
    return (
        <Routes>
            <Route
                path="/"
                element={
                    <PublicRoute>
                        <Login />
                    </PublicRoute>
                }
            />
            <Route
                path="/register"
                element={
                    <PublicRoute>
                        <Registration />
                    </PublicRoute>
                }
            />
            <Route
                path="/unauthorized"
                element={
                    <ProtectedRoute>
                        <UnauthorizedPage />
                    </ProtectedRoute>
                }
            />
            <Route
                path="/dashboard"
                element={
                    <ProtectedRoute>
                        <DashboardRedirect />
                    </ProtectedRoute>
                }
            />

            <Route
                element={
                    <ProtectedRoute>
                        <Dashboard />
                    </ProtectedRoute>
                }
            >
                <Route path="/profile" element={<Profile />} />

                <Route element={<RoleRoute allowedRoles={["ADMIN"]} />}>
                    <Route path="/admin/dashboard" element={<AdminDashboard />} />
                    <Route path="/admin/cafeterias" element={<CafeteriaManagement />} />
                    <Route path="/admin/employees" element={<EmployeeAssignments />} />
                    <Route path="/admin/customers" element={<CustomerManagement />} />
                    <Route path="/admin/items" element={<ItemManagement />} />
                    <Route
                        path="/admin/assignments"
                        element={<Navigate to="/admin/employees" replace />}
                    />
                </Route>

                <Route element={<RoleRoute allowedRoles={["EMPLOYEE"]} />}>
                    <Route path="/employee/dashboard" element={<EmployeeDashboard />} />
                </Route>

                <Route element={<RoleRoute allowedRoles={["CUSTOMER"]} />}>
                    <Route path="/customer/dashboard" element={<CustomerDashboard />} />
                </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}