import { useEffect, useState } from "react";
import {
    deleteCustomer,
    getCustomers,
    type CustomerUser,
} from "../../api/cafeteriaService.ts";
import { logAdminAction } from "../../api/activityHistory.ts";
import { getCurrentUser } from "../../auth/auth.ts";
import { type ApiError } from "../../api/apiClient.ts";
import DeleteConfirmBanner from "./DeleteConfirmBanner.tsx";
import "../dashboard.css";

export default function CustomerManagement() {
    const user = getCurrentUser();
    const adminName =
        user?.name || user?.fullName || user?.email || "Admin";

    const [customers, setCustomers] = useState<CustomerUser[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>("");
    const [success, setSuccess] = useState<string>("");

    const [selectedCustomer, setSelectedCustomer] =
        useState<CustomerUser | null>(null);
    const [confirmDeleteCust, setConfirmDeleteCust] =
        useState<CustomerUser | null>(null);

    async function fetchCustomers(): Promise<void> {
        setLoading(true);
        setError("");
        try {
            const list = await getCustomers();
            setCustomers(list);
        } catch (err) {
            const apiErr = err as ApiError;
            setError(apiErr?.message || "Could not load customers.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void fetchCustomers();
    }, []);

    async function handleConfirmDelete(): Promise<void> {
        if (!confirmDeleteCust) return;
        const targetId = confirmDeleteCust.id;
        const targetName =
            confirmDeleteCust.fullName || confirmDeleteCust.name || "Customer";

        setError("");
        setSuccess("");
        try {
            await deleteCustomer(targetId);

            logAdminAction({
                category: "CUSTOMER",
                action: "Delete Customer",
                targetName,
                details: `Deleted customer #${targetId}`,
                performedBy: adminName,
            });

            if (selectedCustomer?.id === targetId) setSelectedCustomer(null);
            setConfirmDeleteCust(null);
            setSuccess("Customer deleted successfully.");
            await fetchCustomers();
        } catch (err) {
            const apiErr = err as ApiError;
            setConfirmDeleteCust(null);
            setError(apiErr?.message || "Failed to delete customer.");
        }
    }

    return (
        <div className="dashboard-content">
            <section className="dashboard-home-card">
                <span className="dashboard-eyebrow">CUSTOMERS</span>
                <h2 className="dashboard-title">Customer Management</h2>
                <p className="dashboard-subtitle">
                    View registered customers, inspect details, or remove accounts.
                </p>

                {error && (
                    <div role="alert" className="dashboard-alert dashboard-alert-error">
                        {error}
                    </div>
                )}
                {success && (
                    <div role="status" className="dashboard-alert dashboard-alert-success">
                        {success}
                    </div>
                )}

                {confirmDeleteCust && (
                    <DeleteConfirmBanner
                        itemName={
                            confirmDeleteCust.fullName ||
                            confirmDeleteCust.name ||
                            "Customer"
                        }
                        onConfirm={() => void handleConfirmDelete()}
                        onCancel={() => setConfirmDeleteCust(null)}
                    />
                )}

                {selectedCustomer && (
                    <div className="dashboard-info-card" style={{ marginBottom: "18px" }}>
                        <div className="dashboard-header-row">
                            <div>
                                <span className="dashboard-eyebrow">CUSTOMER DETAILS</span>
                                <h3>{selectedCustomer.fullName || selectedCustomer.name}</h3>
                                <p>
                                    <strong>ID:</strong> #{selectedCustomer.id}
                                </p>
                                <p>
                                    <strong>Email:</strong> {selectedCustomer.email || "—"}
                                </p>
                                <p>
                                    <strong>Phone:</strong> {selectedCustomer.phone || "—"}
                                </p>
                                <p>
                                    <strong>Role:</strong> CUSTOMER
                                </p>
                            </div>
                            <button
                                type="button"
                                className="dashboard-secondary"
                                onClick={() => setSelectedCustomer(null)}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                )}

                <div className="dashboard-table-wrap">
                    {loading ? (
                        <p className="dashboard-muted">Loading customers...</p>
                    ) : customers.length === 0 ? (
                        <p className="dashboard-muted">No active customers found.</p>
                    ) : (
                        <table className="dashboard-table">
                            <thead>
                            <tr>
                                <th>ID</th>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Phone</th>
                                <th>Actions</th>
                            </tr>
                            </thead>
                            <tbody>
                            {customers.map((cust) => (
                                <tr key={String(cust.id)}>
                                    <td>{cust.id}</td>
                                    <td>{cust.fullName || cust.name}</td>
                                    <td>{cust.email || "—"}</td>
                                    <td>{cust.phone || "—"}</td>
                                    <td className="dashboard-row-actions">
                                        <button
                                            type="button"
                                            className="dashboard-secondary"
                                            onClick={() => setSelectedCustomer(cust)}
                                        >
                                            Show
                                        </button>
                                        <button
                                            type="button"
                                            className="dashboard-secondary"
                                            onClick={() => setConfirmDeleteCust(cust)}
                                        >
                                            Delete
                                        </button>
                                    </td>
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