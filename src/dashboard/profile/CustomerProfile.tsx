import { useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../auth/auth.ts";
import "../dashboard.css";

export default function CustomerProfile() {
    const navigate = useNavigate();
    const user = getCurrentUser();
    const extraUser = user as (typeof user & { phone?: string }) | null;

    const displayName =
        user?.name || user?.fullName || user?.email?.split("@")[0] || "Customer";
    const email = user?.email || "—";

    return (
        <div className="dashboard-content" style={{ display: "grid", gap: "20px" }}>
            {/* 1. معلومات الزبون */}
            <section className="dashboard-home-card">
                <div className="dashboard-header-row">
                    <div>
                        <span className="dashboard-eyebrow">CUSTOMER PROFILE</span>
                        <h1 className="dashboard-title">{displayName}</h1>
                        <p className="dashboard-subtitle">
                            Your personal account information and order activity.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="dashboard-secondary"
                        onClick={() => navigate("/customer/dashboard")}
                    >
                        Back to Cafeterias
                    </button>
                </div>

                <div className="dashboard-info-card">
                    <div
                        className="dashboard-header-row"
                        style={{ marginBottom: "10px" }}
                    >
                        <h3>Personal Information</h3>
                        <span className="dashboard-badge">Customer</span>
                    </div>
                    <p>
                        <strong>Full Name:</strong> {displayName}
                    </p>
                    <p>
                        <strong>Email:</strong> {email}
                    </p>
                    {extraUser?.phone && (
                        <p>
                            <strong>Phone:</strong> {extraUser.phone}
                        </p>
                    )}
                    <p>
                        <strong>Role:</strong> CUSTOMER
                    </p>
                </div>
            </section>

            {/* 2. خانة فارغة لسجل الطلبات (Order History) */}
            <section className="dashboard-home-card">
                <span className="dashboard-eyebrow">ORDERS & ACTIVITY</span>
                <h2 className="dashboard-title" style={{ fontSize: "1.35rem" }}>
                    Order History
                </h2>
                <p className="dashboard-subtitle">
                    A complete log of all orders placed from your account.
                </p>

                <div className="dashboard-info-card" style={{ overflowX: "auto" }}>
                    <table
                        style={{
                            width: "100%",
                            borderCollapse: "collapse",
                            textAlign: "left",
                        }}
                    >
                        <thead>
                        <tr style={{ borderBottom: "1px solid #e5e7eb" }}>
                            <th style={{ padding: "10px" }}>Order #</th>
                            <th style={{ padding: "10px" }}>Cafeteria</th>
                            <th style={{ padding: "10px" }}>Items</th>
                            <th style={{ padding: "10px" }}>Total</th>
                            <th style={{ padding: "10px" }}>Status</th>
                            <th style={{ padding: "10px" }}>Date</th>
                        </tr>
                        </thead>
                        <tbody>
                        <tr>
                            <td
                                colSpan={6}
                                className="dashboard-muted"
                                style={{ padding: "24px 10px", textAlign: "center" }}
                            >
                                No orders yet. Your order history will appear here once you
                                start ordering meals.
                            </td>
                        </tr>
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}