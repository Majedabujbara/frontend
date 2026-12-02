import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../auth/auth.ts";
import {
    getCafeteriaById,
    getFreshCurrentUser,
    type Cafeteria,
} from "../../api/cafeteriaService.ts";
import {
    getEmployeeOperations,
    getEmployeeTransfers,
    type EmployeeOperationItem,
    type EmployeeTransferItem,
} from "../../api/activityHistory.ts";
import AccountSettings from "./AccountSettings.tsx";
import "../dashboard.css";

export default function EmployeeProfile() {
    const navigate = useNavigate();
    const user = getCurrentUser();
    const extraUser = user as (typeof user & {
        id?: string | number;
        phone?: string;
    }) | null;

    const [displayName, setDisplayName] = useState<string>(
        user?.name || user?.fullName || user?.email?.split("@")[0] || "Staff Member"
    );
    const [email, setEmail] = useState<string>(user?.email || "—");
    const [phone, setPhone] = useState<string>(extraUser?.phone || "");
    const [activeCafeteriaId, setActiveCafeteriaId] = useState<
        number | string | null | undefined
    >(user?.cafeteriaId);

    const [currentCafeteria, setCurrentCafeteria] = useState<Cafeteria | null>(
        null
    );
    const [loadingCafeteria, setLoadingCafeteria] = useState<boolean>(true);
    const [transfers, setTransfers] = useState<EmployeeTransferItem[]>([]);
    const [operations, setOperations] = useState<EmployeeOperationItem[]>([]);

    useEffect(() => {
        const identity = { id: extraUser?.id, email: user?.email };
        setTransfers(getEmployeeTransfers(identity));
        setOperations(getEmployeeOperations(identity));

        let active = true;
        async function loadFreshProfileAndCafeteria(): Promise<void> {
            let resolvedCafId = user?.cafeteriaId;

            try {
                const fresh = await getFreshCurrentUser();
                if (!active) return;
                if (fresh.fullName || fresh.name) {
                    setDisplayName(fresh.fullName || fresh.name || displayName);
                }
                if (fresh.email) setEmail(fresh.email);
                if (fresh.phone) setPhone(fresh.phone);
                resolvedCafId = fresh.cafeteriaId ?? resolvedCafId;
                setActiveCafeteriaId(resolvedCafId);
            } catch {
                // Fallback to stored session
            }

            if (resolvedCafId == null || String(resolvedCafId).trim() === "") {
                if (active) {
                    setCurrentCafeteria(null);
                    setLoadingCafeteria(false);
                }
                return;
            }

            try {
                const caf = await getCafeteriaById(resolvedCafId);
                if (active) setCurrentCafeteria(caf);
            } catch {
                if (active) setCurrentCafeteria(null);
            } finally {
                if (active) setLoadingCafeteria(false);
            }
        }

        void loadFreshProfileAndCafeteria();
        return () => {
            active = false;
        };
    }, [extraUser?.id, user?.cafeteriaId, user?.email]);

    return (
        <div className="dashboard-content" style={{ display: "grid", gap: "20px" }}>
            <section className="dashboard-home-card">
                <div className="dashboard-header-row">
                    <div>
                        <span className="dashboard-eyebrow">EMPLOYEE PROFILE</span>
                        <h1 className="dashboard-title">{displayName}</h1>
                        <p className="dashboard-subtitle">
                            Staff account details, current assigned cafeteria, and history.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="dashboard-secondary"
                        onClick={() => navigate("/employee/dashboard")}
                    >
                        Back to My Cafeteria
                    </button>
                </div>

                <div className="dashboard-info-card">
                    <div
                        className="dashboard-header-row"
                        style={{ marginBottom: "10px" }}
                    >
                        <h3>Staff Information</h3>
                        <span className="dashboard-badge">Cafeteria Staff</span>
                    </div>
                    <p>
                        <strong>Full Name:</strong> {displayName}
                    </p>
                    <p>
                        <strong>Email:</strong> {email}
                    </p>
                    {phone && (
                        <p>
                            <strong>Phone:</strong> {phone}
                        </p>
                    )}
                    <p>
                        <strong>Role:</strong> EMPLOYEE
                    </p>
                </div>
            </section>

            <AccountSettings
                onProfileChange={(p) => {
                    if (p.fullName) setDisplayName(p.fullName);
                    if (p.email) setEmail(p.email);
                    setPhone(p.phone || "");
                }}
            />

            <section className="dashboard-home-card">
                <span className="dashboard-eyebrow">ASSIGNMENT & TRANSFERS</span>
                <h2 className="dashboard-title" style={{ fontSize: "1.35rem" }}>
                    Current & Previous Cafeterias
                </h2>
                <p className="dashboard-subtitle">
                    Your active cafeteria assignment and full transfer history.
                </p>

                <div className="dashboard-info-card" style={{ marginBottom: "16px" }}>
                    <div
                        className="dashboard-header-row"
                        style={{ marginBottom: "8px" }}
                    >
                        <h3>Current Assigned Cafeteria</h3>
                        <span className="dashboard-badge">Active</span>
                    </div>
                    {loadingCafeteria ? (
                        <p className="dashboard-muted">Loading current cafeteria...</p>
                    ) : currentCafeteria ? (
                        <>
                            <p>
                                <strong>Name:</strong> {currentCafeteria.name}
                            </p>
                            <p>
                                <strong>Cafeteria ID:</strong> #{currentCafeteria.id}
                            </p>
                            <p>
                                <strong>Phone:</strong> {currentCafeteria.phone || "—"}
                            </p>
                        </>
                    ) : activeCafeteriaId != null &&
                    String(activeCafeteriaId).trim() !== "" ? (
                        <p>
                            <strong>Cafeteria ID:</strong> #{activeCafeteriaId}
                        </p>
                    ) : (
                        <p className="dashboard-muted">
                            No cafeteria is currently assigned to your account.
                        </p>
                    )}
                </div>

                <h3 style={{ marginBottom: "10px" }}>
                    Transfer History (Previous Cafeterias)
                </h3>
                {transfers.length === 0 ? (
                    <div className="dashboard-info-card">
                        <p className="dashboard-muted" style={{ margin: 0 }}>
                            No previous cafeteria transfers recorded for your account.
                        </p>
                    </div>
                ) : (
                    <div className="dashboard-cards-grid">
                        {transfers.map((tr) => (
                            <article key={tr.id} className="dashboard-item-card">
                                <div
                                    className="dashboard-header-row"
                                    style={{ marginBottom: "8px" }}
                                >
                                    <span className="dashboard-badge">Transfer</span>
                                    <small className="dashboard-muted">
                                        {new Date(tr.timestamp).toLocaleDateString()}
                                    </small>
                                </div>
                                <p>
                                    <strong>From:</strong> {tr.fromCafeteria}
                                </p>
                                <p>
                                    <strong>To:</strong> {tr.toCafeteria}
                                </p>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            <section className="dashboard-home-card">
                <span className="dashboard-eyebrow">STAFF OPERATIONS</span>
                <h2 className="dashboard-title" style={{ fontSize: "1.35rem" }}>
                    My Operations History
                </h2>
                <p className="dashboard-subtitle">
                    All cafeteria and order operations performed by this employee.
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
                            <th style={{ padding: "10px" }}>Operation #</th>
                            <th style={{ padding: "10px" }}>Type</th>
                            <th style={{ padding: "10px" }}>Details</th>
                            <th style={{ padding: "10px" }}>Date & Time</th>
                        </tr>
                        </thead>
                        <tbody>
                        {operations.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={4}
                                    className="dashboard-muted"
                                    style={{ padding: "24px 10px", textAlign: "center" }}
                                >
                                    No employee operations recorded yet.
                                </td>
                            </tr>
                        ) : (
                            operations.map((op) => (
                                <tr
                                    key={op.id}
                                    style={{ borderBottom: "1px solid #f3f4f6" }}
                                >
                                    <td style={{ padding: "10px" }}>{op.id.slice(0, 8)}</td>
                                    <td style={{ padding: "10px" }}>{op.operationType}</td>
                                    <td style={{ padding: "10px" }}>{op.description}</td>
                                    <td style={{ padding: "10px" }}>
                                        {new Date(op.timestamp).toLocaleString()}
                                    </td>
                                </tr>
                            ))
                        )}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}