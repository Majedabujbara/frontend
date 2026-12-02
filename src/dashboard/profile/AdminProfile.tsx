import { useEffect, useState } from "react";
import { getCurrentUser } from "../../auth/auth.ts";
import {
    getAdminHistory,
    type AdminHistoryItem,
} from "../../api/activityHistory.ts";
import AccountSettings from "./AccountSettings.tsx";
import "../dashboard.css";

type HistoryFilter =
    | "ALL"
    | "EMPLOYEE_TRANSFER"
    | "EMPLOYEE_CREATE"
    | "CAFETERIA";

function readStringField(value: unknown, fallback: string): string {
    return typeof value === "string" && value.trim() ? value : fallback;
}

export default function AdminProfile() {
    const user = getCurrentUser();
    const [adminEmail, setAdminEmail] = useState<string>(
        readStringField(user?.email, "—")
    );
    const [adminName, setAdminName] = useState<string>(
        readStringField(
            user?.name,
            readStringField(
                user?.fullName,
                adminEmail !== "—" ? adminEmail.split("@")[0] : "Admin"
            )
        )
    );
    const [adminPhone, setAdminPhone] = useState<string>(
        readStringField(user?.phone, "—")
    );
    const initials = adminName.trim().slice(0, 2).toUpperCase();

    const [history, setHistory] = useState<AdminHistoryItem[]>([]);
    const [filter, setFilter] = useState<HistoryFilter>("ALL");

    useEffect(() => {
        setHistory(getAdminHistory());
    }, []);

    const filteredHistory = history.filter((item) => {
        if (filter === "ALL") return true;
        return item.category === filter;
    });

    return (
        <div className="dashboard-content">
            <section className="dashboard-home-card">
                <div className="dashboard-header-row">
                    <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                        <div
                            className="dashboard-admin-avatar"
                            style={{ width: "54px", height: "54px", fontSize: "18px" }}
                        >
                            {initials}
                        </div>
                        <div>
                            <span className="dashboard-eyebrow">ADMIN PROFILE</span>
                            <h1 className="dashboard-title" style={{ marginBottom: "4px" }}>
                                {adminName}
                            </h1>
                            <p className="dashboard-subtitle" style={{ marginBottom: 0 }}>
                                System Administrator · Luqmatna
                            </p>
                        </div>
                    </div>
                </div>

                <div className="dashboard-stats-grid" style={{ marginTop: "18px" }}>
                    <div className="dashboard-stat-card">
                        <span className="dashboard-stat-label">Full Name</span>
                        <strong className="dashboard-stat-value" style={{ fontSize: "16px" }}>
                            {adminName}
                        </strong>
                    </div>
                    <div className="dashboard-stat-card">
                        <span className="dashboard-stat-label">Email</span>
                        <strong className="dashboard-stat-value" style={{ fontSize: "16px" }}>
                            {adminEmail}
                        </strong>
                    </div>
                    <div className="dashboard-stat-card">
                        <span className="dashboard-stat-label">Phone</span>
                        <strong className="dashboard-stat-value" style={{ fontSize: "16px" }}>
                            {adminPhone}
                        </strong>
                    </div>
                    <div className="dashboard-stat-card">
                        <span className="dashboard-stat-label">Role</span>
                        <strong className="dashboard-stat-value" style={{ fontSize: "16px" }}>
                            ADMIN
                        </strong>
                    </div>
                </div>
            </section>

            <AccountSettings
                onProfileChange={(p) => {
                    setAdminName(readStringField(p.fullName, adminName));
                    setAdminEmail(readStringField(p.email, adminEmail));
                    setAdminPhone(readStringField(p.phone, "—"));
                }}
            />

            <section className="dashboard-home-card">
                <div className="dashboard-header-row">
                    <div>
                        <span className="dashboard-eyebrow">AUDIT LOG</span>
                        <h2 className="dashboard-title">Admin Activity History</h2>
                        <p className="dashboard-subtitle">
                            Log of employee transfers, created employees, and cafeteria changes.
                        </p>
                    </div>

                    <div className="dashboard-actions-row" style={{ marginTop: 0 }}>
                        {(
                            [
                                ["ALL", "All"],
                                ["EMPLOYEE_TRANSFER", "Employee Transfers"],
                                ["EMPLOYEE_CREATE", "Created Employees"],
                                ["CAFETERIA", "Cafeteria Changes"],
                            ] as [HistoryFilter, string][]
                        ).map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                className={
                                    filter === key
                                        ? "dashboard-primary"
                                        : "dashboard-secondary"
                                }
                                onClick={() => setFilter(key)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="dashboard-table-wrap">
                    {filteredHistory.length === 0 ? (
                        <p className="dashboard-muted">
                            No recorded actions in this category yet.
                        </p>
                    ) : (
                        <table className="dashboard-table">
                            <thead>
                            <tr>
                                <th>Date</th>
                                <th>Action</th>
                                <th>Target</th>
                                <th>Details</th>
                                <th>By</th>
                            </tr>
                            </thead>
                            <tbody>
                            {filteredHistory.map((item) => (
                                <tr key={item.id}>
                                    <td>{new Date(item.timestamp).toLocaleString()}</td>
                                    <td>
                                        <span className="dashboard-badge">{item.action}</span>
                                    </td>
                                    <td>{item.targetName}</td>
                                    <td>{item.details}</td>
                                    <td>{item.performedBy}</td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </section>
        </div>
    );
}