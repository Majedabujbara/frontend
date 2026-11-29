import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { cafeteriaService } from "../../api/cafeteriaService.js";

export default function AdminDashboard() {
    const navigate = useNavigate();
    const [cafeterias, setCafeterias] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        Promise.all([
            cafeteriaService.getAllCafeterias().catch(() => []),
            cafeteriaService.getEmployees().catch(() => []),
        ])
            .then(([cafList, empList]) => {
                setCafeterias(Array.isArray(cafList) ? cafList : []);
                setEmployees(Array.isArray(empList) ? empList : []);
            })
            .finally(() => setLoading(false));
    }, []);

    const assignedCount = employees.filter(
        (e) => e.cafeteria || e.cafeteriaId != null || e.cafeteriaName
    ).length;

    return (
        <>
            <div className="dashboard-heading">
                <div>
                    <span className="dashboard-eyebrow">LUQMATNA ADMIN</span>
                    <h1>Admin Dashboard</h1>
                    <p>Overview of university cafeterias and staff assignments.</p>
                </div>
            </div>

            <section className="dashboard-stats">
                <article>
                    <span>Total Cafeterias</span>
                    <strong>{loading ? "..." : cafeterias.length}</strong>
                </article>
                <article>
                    <span>Total Employees</span>
                    <strong>{loading ? "..." : employees.length}</strong>
                </article>
                <article>
                    <span>Assigned Staff</span>
                    <strong>{loading ? "..." : assignedCount}</strong>
                </article>
            </section>

            <section className="dashboard-home-card">
                <h2>Cafeteria Operations</h2>
                <p>
                    Add or update campus cafeterias and manage which employees are
                    assigned to each location.
                </p>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                        className="dashboard-primary"
                        onClick={() => navigate("/admin/cafeterias")}
                    >
                        Manage Cafeterias
                    </button>
                    <button
                        className="dashboard-secondary"
                        onClick={() => navigate("/admin/employees")}
                    >
                        Employee Assignments
                    </button>
                </div>
            </section>
        </>
    );
}