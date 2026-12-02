import { useEffect, useState } from "react";
import {
    getCafeteriaById,
    type Cafeteria,
} from "../../api/cafeteriaService.ts";
import { getCurrentUser } from "../../auth/auth.ts";
import { type ApiError } from "../../api/apiClient.ts";
import "../dashboard.css";

export default function EmployeeDashboard() {
    const user = getCurrentUser();
    const cafeteriaId = user?.cafeteriaId;

    const [cafeteria, setCafeteria] = useState<Cafeteria | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>("");

    useEffect(() => {
        let active = true;

        async function loadCafeteria(): Promise<void> {
            if (cafeteriaId == null || String(cafeteriaId).trim() === "") {
                if (active) {
                    setError("No cafeteria is currently assigned to your account.");
                    setLoading(false);
                }
                return;
            }

            setLoading(true);
            setError("");
            try {
                const data = await getCafeteriaById(cafeteriaId);
                if (!active) return;
                setCafeteria(data);
            } catch (err) {
                if (!active) return;
                const apiErr = err as ApiError;
                setError(apiErr?.message || "Failed to load your assigned cafeteria.");
            } finally {
                if (active) setLoading(false);
            }
        }

        void loadCafeteria();
        return () => {
            active = false;
        };
    }, [cafeteriaId]);

    return (
        <div className="dashboard-content">
            <section className="dashboard-home-card">
                <span className="dashboard-eyebrow">EMPLOYEE WORKSPACE</span>
                <h1 className="dashboard-title">My Assigned Cafeteria</h1>
                <p className="dashboard-subtitle">
                    Details for the cafeteria assigned to your staff account.
                </p>

                {error && (
                    <div role="alert" className="dashboard-alert dashboard-alert-error">
                        {error}
                    </div>
                )}

                {loading ? (
                    <p className="dashboard-muted">Loading cafeteria details...</p>
                ) : cafeteria ? (
                    <div className="dashboard-info-card">
                        <h3>{cafeteria.name}</h3>
                        <p>
                            <strong>Cafeteria ID:</strong> {cafeteria.id}
                        </p>
                        <p>
                            <strong>Phone:</strong> {cafeteria.phone || "Not specified"}
                        </p>
                        {cafeteria.createdAt && (
                            <p>
                                <strong>Created:</strong>{" "}
                                {new Date(cafeteria.createdAt).toLocaleDateString()}
                            </p>
                        )}

                        {cafeteria.employees && (
                            <>
                                <h3 style={{ marginTop: "16px" }}>
                                    Cafeteria Staff ({cafeteria.employees.length})
                                </h3>
                                {cafeteria.employees.length === 0 ? (
                                    <p className="dashboard-muted">No staff listed.</p>
                                ) : (
                                    <ul style={{ margin: 0, paddingLeft: "18px" }}>
                                        {cafeteria.employees.map((emp) => (
                                            <li key={emp.id}>
                                                {emp.fullName} · {emp.email}
                                                {emp.phone ? ` · ${emp.phone}` : ""}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </>
                        )}
                    </div>
                ) : null}
            </section>
        </div>
    );
}