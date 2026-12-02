import { useEffect, useState, type SyntheticEvent } from "react";
import {
    createCustomer,
    deleteCustomer,
    getCustomers,
    updateCustomer,
    type CustomerUser,
} from "../../api/cafeteriaService.ts";
import {
    NAME_PATTERN,
    PASSWORD_HINT,
    PASSWORD_PATTERN,
    PHONE_PATTERN,
} from "../../api/userService.ts";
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
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [error, setError] = useState<string>("");
    const [success, setSuccess] = useState<string>("");

    const [selectedCustomer, setSelectedCustomer] =
        useState<CustomerUser | null>(null);
    const [editingCustomer, setEditingCustomer] =
        useState<CustomerUser | null>(null);
    const [confirmDeleteCust, setConfirmDeleteCust] =
        useState<CustomerUser | null>(null);

    const [fullName, setFullName] = useState<string>("");
    const [email, setEmail] = useState<string>("");
    const [phone, setPhone] = useState<string>("");
    const [password, setPassword] = useState<string>("");
    const [showCreateForm, setShowCreateForm] = useState<boolean>(false);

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

    function resetForm(): void {
        setEditingCustomer(null);
        setShowCreateForm(false);
        setFullName("");
        setEmail("");
        setPhone("");
        setPassword("");
    }

    function handleOpenCreate(): void {
        resetForm();
        setShowCreateForm(true);
        setError("");
        setSuccess("");
    }

    function validateCustomerFields(requirePassword: boolean): string | null {
        const cleanName = fullName.trim();
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanName || !cleanEmail || !phone.trim()) {
            return "Full name, email, and phone are required.";
        }
        if (!NAME_PATTERN.test(cleanName) || cleanName.split(" ").length < 2) {
            return "Full name must be at least two words, letters only.";
        }
        if (cleanEmail.endsWith("@emp.com") || cleanEmail.endsWith("@admin.com")) {
            return "Customer email cannot end with @emp.com or @admin.com.";
        }
        if (!PHONE_PATTERN.test(phone.trim())) {
            return "Phone must be a 10-digit Jordanian number starting with 077, 078, or 079.";
        }
        if (requirePassword && !PASSWORD_PATTERN.test(password)) {
            return `Password: ${PASSWORD_HINT}`;
        }
        return null;
    }

    async function handleCreateSubmit(
        event: SyntheticEvent<HTMLFormElement>
    ): Promise<void> {
        event.preventDefault();
        const problem = validateCustomerFields(true);
        if (problem) {
            setError(problem);
            return;
        }

        setSubmitting(true);
        setError("");
        setSuccess("");

        try {
            await createCustomer({
                name: fullName.trim(),
                email: email.trim(),
                phone: phone.trim(),
                password,
            });

            logAdminAction({
                category: "CUSTOMER",
                action: "Create Customer",
                targetName: fullName.trim(),
                details: `Created customer account (${email.trim().toLowerCase()})`,
                performedBy: adminName,
            });

            resetForm();
            setSuccess("Customer created successfully.");
            await fetchCustomers();
        } catch (err) {
            const apiErr = err as ApiError;
            setError(apiErr?.message || "Failed to create customer.");
        } finally {
            setSubmitting(false);
        }
    }

    function handleEdit(customer: CustomerUser): void {
        setShowCreateForm(false);
        setPassword("");
        setEditingCustomer(customer);
        setFullName(customer.fullName || customer.name || "");
        setEmail(customer.email || "");
        setPhone(customer.phone || "");
        setError("");
        setSuccess("");
    }

    async function handleSubmit(
        event: SyntheticEvent<HTMLFormElement>
    ): Promise<void> {
        event.preventDefault();
        if (!editingCustomer) return;

        const problem = validateCustomerFields(false);
        if (problem) {
            setError(problem);
            return;
        }

        setSubmitting(true);
        setError("");
        setSuccess("");

        try {
            await updateCustomer(editingCustomer.id, {
                name: fullName.trim(),
                email: email.trim(),
                phone: phone.trim() || undefined,
            });

            logAdminAction({
                category: "CUSTOMER",
                action: "Edit Customer",
                targetName: fullName.trim(),
                details: `Updated customer account (${email.trim()})`,
                performedBy: adminName,
            });

            resetForm();
            setSuccess("Customer updated successfully.");
            await fetchCustomers();
        } catch (err) {
            const apiErr = err as ApiError;
            setError(apiErr?.message || "Failed to update customer.");
        } finally {
            setSubmitting(false);
        }
    }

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

            if (editingCustomer?.id === targetId) resetForm();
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
                <div className="dashboard-header-row">
                    <div>
                        <span className="dashboard-eyebrow">CUSTOMERS</span>
                        <h2 className="dashboard-title">Customer Management</h2>
                        <p className="dashboard-subtitle">
                            View registered customers, add new ones, update info, or remove accounts.
                        </p>
                    </div>
                    {!showCreateForm && (
                        <button
                            type="button"
                            className="dashboard-primary"
                            onClick={handleOpenCreate}
                        >
                            + Add Customer
                        </button>
                    )}
                </div>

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

                {(editingCustomer || showCreateForm) && (
                    <form
                        onSubmit={showCreateForm ? handleCreateSubmit : handleSubmit}
                        className="dashboard-form-grid"
                    >
                        <div className="dashboard-field">
                            <label htmlFor="cust-name">Full Name</label>
                            <input
                                id="cust-name"
                                type="text"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                required
                            />
                        </div>

                        <div className="dashboard-field">
                            <label htmlFor="cust-email">Email</label>
                            <input
                                id="cust-email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>

                        <div className="dashboard-field">
                            <label htmlFor="cust-phone">Phone Number</label>
                            <input
                                id="cust-phone"
                                type="tel"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="0790000000"
                                required
                            />
                        </div>

                        {showCreateForm && (
                            <div className="dashboard-field">
                                <label htmlFor="cust-pass">Password</label>
                                <input
                                    id="cust-pass"
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter password"
                                    autoComplete="new-password"
                                    required
                                />
                                <small className="dashboard-muted">{PASSWORD_HINT}</small>
                            </div>
                        )}

                        <div className="dashboard-form-actions">
                            <button
                                type="submit"
                                disabled={submitting}
                                className="dashboard-primary"
                            >
                                {submitting
                                    ? "Saving..."
                                    : showCreateForm
                                        ? "Create Customer"
                                        : "Update Customer"}
                            </button>
                            <button
                                type="button"
                                className="dashboard-secondary"
                                onClick={resetForm}
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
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
                                            onClick={() => handleEdit(cust)}
                                        >
                                            Edit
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