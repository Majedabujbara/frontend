import { useEffect, useState } from "react";
import { cafeteriaService } from "../../api/cafeteriaService.js";
import { getCurrentUser } from "../../auth/auth.js";

function formatDate(value) {
    if (!value) return "—";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
        ? String(value)
        : parsed.toLocaleDateString();
}

export default function EmployeeDashboard() {
    const user = getCurrentUser();
    const [cafeteria, setCafeteria] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        cafeteriaService
            .getMyCafeteria()
            .then((data) => setCafeteria(data))
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    }, []);

    const cafId = cafeteria?.cafeteriaId ?? cafeteria?.id ?? user?.cafeteriaId;

    return (
        <>
            <div className="dashboard-heading">
                <div>
                    <span className="dashboard-eyebrow">LUQMATNA STAFF</span>
                    <h1>Employee Dashboard</h1>
                    <p>View details for the cafeteria you are assigned to.</p>
                </div>
            </div>

            {loading ? (
                <section className="dashboard-home-card">
                    <p>Loading your assigned cafeteria...</p>
                </section>
            ) : error || !cafeteria ? (
                <section className="dashboard-home-card">
                    <h2>Assigned Cafeteria Unavailable</h2>
                    <p>
                        {error ||
                            "You are not currently assigned to any university cafeteria. Please contact an administrator."}
                    </p>
                </section>
            ) : (
                <section className="dashboard-home-card" style={{ maxWidth: 560 }}>
          <span className="dashboard-status" style={{ marginBottom: 12 }}>
            Assigned Cafeteria #{cafId}
          </span>
                    <h2>{cafeteria.name}</h2>
                    <p>Read-only workplace details for your current assignment</p>

                    <div className="dashboard-detail-row">
                        <span>Cafeteria ID</span>
                        <strong>#{cafId}</strong>
                    </div>

                    <div className="dashboard-detail-row">
                        <span>Phone Number</span>
                        <strong>{cafeteria.phone || "Not specified"}</strong>
                    </div>

                    <div className="dashboard-detail-row">
                        <span>Created At</span>
                        <strong>{formatDate(cafeteria.createdAt)}</strong>
                    </div>
                </section>
            )}
        </>
    );
}