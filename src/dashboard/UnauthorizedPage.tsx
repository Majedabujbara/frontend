import { useNavigate } from "react-router-dom";
import { getUserRole, getDashboardPathByRole } from "../auth/auth.ts";
import "./dashboard.css";

export default function UnauthorizedPage() {
    const navigate = useNavigate();
    const role = getUserRole();

    return (
        <div
            style={{
                minHeight: "100vh",
                display: "grid",
                placeItems: "center",
                background: "#f7f3ec",
                padding: 20,
                fontFamily: "Tahoma, Arial, sans-serif",
                color: "#29251f",
            }}
        >
            <section
                className="dashboard-home-card"
                style={{ maxWidth: 460, textAlign: "center", background: "#fff" }}
            >
        <span
            className="dashboard-eyebrow"
            style={{ color: "#a8661d", fontWeight: 800 }}
        >
          403 FORBIDDEN
        </span>
                <h2 style={{ marginTop: 10 }}>Access Denied</h2>
                <p style={{ color: "#81796f" }}>
                    You do not have permission to view this page with your current role.
                </p>
                <button
                    type="button"
                    onClick={() =>
                        navigate(getDashboardPathByRole(role), { replace: true })
                    }
                    style={{
                        marginTop: 8,
                        border: 0,
                        borderRadius: 9,
                        background: "#a8661d",
                        color: "#ffffff",
                        padding: "11px 18px",
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: "pointer",
                    }}
                >
                    Back to My Dashboard
                </button>
            </section>
        </div>
    );
}