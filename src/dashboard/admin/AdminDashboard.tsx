import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    getAllCafeterias,
    getEmployees,
    getCustomers,
    type Cafeteria,
    type EmployeeUser,
    type CustomerUser,
} from "../../api/cafeteriaService.ts";
import { getCurrentUser } from "../../auth/auth.ts";
import { type ApiError } from "../../api/apiClient.ts";
import "../dashboard.css";

export default function AdminDashboard() {
    const navigate = useNavigate();
    const user = getCurrentUser();

    const [cafeterias, setCafeterias] = useState<Cafeteria[]>([]);
    const [employees, setEmployees] = useState<EmployeeUser[]>([]);
    const [customers, setCustomers] = useState<CustomerUser[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>("");

    useEffect(() => {
        let active = true;

        async function loadOverview(): Promise<void> {
            setLoading(true);
            setError("");
            try {
                const [cafs, emps, custs] = await Promise.all([
                    getAllCafeterias(),
                    getEmployees(),
                    getCustomers(),
                ]);
                if (!active) return;
                setCafeterias(cafs);
                setEmployees(emps);
                setCustomers(custs);
            } catch (err) {
                if (!active) return;
                const apiErr = err as ApiError;
                setError(apiErr?.message || "Failed to load admin overview data.");
            } finally {
                if (active) setLoading(false);
            }
        }

        void loadOverview();
        return () => {
            active = false;
        };
    }, []);

    const assignedCount = employees.filter(
        (emp) => emp.cafeteriaId != null && String(emp.cafeteriaId).trim() !== ""
    ).length;
    const unassignedCount = Math.max(employees.length - assignedCount, 0);
    const adminName: string =
        typeof user?.name === "string" && user.name.trim()
            ? user.name
            : typeof user?.fullName === "string" && user.fullName.trim()
                ? user.fullName
                : "Admin";

    return (
        <div className="dashboard-content">
            <section className="dashboard-home-card">
                <span className="dashboard-eyebrow">ADMINISTRATION OVERVIEW</span>
                <h1 className="dashboard-title">Welcome back, {adminName}</h1>
                <p className="dashboard-subtitle">
                    Monitor campus cafeterias, review staff assignments, manage customers, and jump to
                    management tools.
                </p>

                {error && (
                    <div role="alert" className="dashboard-alert dashboard-alert-error">
                        {error}
                    </div>
                )}

                <div className="dashboard-stats-grid">
                    <div className="dashboard-stat-card">
                        <span className="dashboard-stat-label">Total Cafeterias</span>
                        <strong className="dashboard-stat-value">
                            {loading ? "..." : cafeterias.length}
                        </strong>
                    </div>

                    <div className="dashboard-stat-card">
                        <span className="dashboard-stat-label">Total Employees</span>
                        <strong className="dashboard-stat-value">
                            {loading ? "..." : employees.length}
                        </strong>
                    </div>

                    <div className="dashboard-stat-card">
                        <span className="dashboard-stat-label">Assigned Staff</span>
                        <strong className="dashboard-stat-value">
                            {loading ? "..." : assignedCount}
                        </strong>
                    </div>

                    <div className="dashboard-stat-card">
                        <span className="dashboard-stat-label">Unassigned Staff</span>
                        <strong className="dashboard-stat-value">
                            {loading ? "..." : unassignedCount}
                        </strong>
                    </div>

                    <div className="dashboard-stat-card">
                        <span className="dashboard-stat-label">Total Customers</span>
                        <strong className="dashboard-stat-value">
                            {loading ? "..." : customers.length}
                        </strong>
                    </div>
                </div>

                <div className="dashboard-actions-row">
                    <button
                        type="button"
                        className="dashboard-primary"
                        onClick={() => navigate("/admin/cafeterias")}
                    >
                        Manage Cafeterias
                    </button>
                    <button
                        type="button"
                        className="dashboard-secondary"
                        onClick={() => navigate("/admin/employees")}
                    >
                        Employee Assignments
                    </button>
                    <button
                        type="button"
                        className="dashboard-secondary"
                        onClick={() => navigate("/admin/customers")}
                    >
                        Manage Customers
                    </button>
                </div>
            </section>
        </div>
    );
}