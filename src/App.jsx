import { Navigate, Route, Routes } from "react-router-dom";
import Login from "./login/login.jsx";
import Registration from "./registration/registration.jsx";
import Dashboard from "./dashboard/Dashboard.jsx";
import UnauthorizedPage from "./dashboard/UnauthorizedPage.jsx";
import AdminDashboard from "./dashboard/admin/AdminDashboard.jsx";
import CafeteriaManagement from "./dashboard/admin/CafeteriaManagement.jsx";
import EmployeeAssignments from "./dashboard/admin/EmployeeAssignments.jsx";
import EmployeeDashboard from "./dashboard/employee/EmployeeDashboard.jsx";
import CustomerDashboard from "./dashboard/customer/CustomerDashboard.jsx";
import {
    ProtectedRoute,
    PublicRoute,
    RoleRoute,
} from "./auth/RouteGuards.jsx";
import { getUserRole, getDashboardPathByRole } from "./auth/auth.js";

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
                <Route element={<RoleRoute allowedRoles={["ADMIN"]} />}>
                    <Route path="/admin/dashboard" element={<AdminDashboard />} />
                    <Route path="/admin/cafeterias" element={<CafeteriaManagement />} />
                    <Route path="/admin/employees" element={<EmployeeAssignments />} />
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