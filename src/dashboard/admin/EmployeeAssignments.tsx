import { useEffect, useState, type SyntheticEvent } from "react";
import {
    createEmployeeAccount,
    deleteEmployee,
    getAllCafeterias,
    getEmployees,
    updateEmployee,
    type Cafeteria,
    type EmployeeUser,
} from "../../api/cafeteriaService.ts";
import {
    logAdminAction,
    logEmployeeTransfer,
} from "../../api/activityHistory.ts";
import { getCurrentUser } from "../../auth/auth.ts";
import { type ApiError } from "../../api/apiClient.ts";
import DeleteConfirmBanner from "./DeleteConfirmBanner.tsx";
import "../dashboard.css";

export default function EmployeeAssignments() {
    const user = getCurrentUser();
    const adminName =
        user?.name || user?.fullName || user?.email || "Admin";

    const [employees, setEmployees] = useState<EmployeeUser[]>([]);
    const [cafeterias, setCafeterias] = useState<Cafeteria[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [error, setError] = useState<string>("");
    const [success, setSuccess] = useState<string>("");

    const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
    const [editingEmp, setEditingEmp] = useState<EmployeeUser | null>(null);
    const [selectedEmp, setSelectedEmp] = useState<EmployeeUser | null>(null);
    const [confirmDeleteEmp, setConfirmDeleteEmp] =
        useState<EmployeeUser | null>(null);

    const [fullName, setFullName] = useState<string>("");
    const [email, setEmail] = useState<string>("");
    const [phone, setPhone] = useState<string>("");
    const [password, setPassword] = useState<string>("");
    const [cafeteriaId, setCafeteriaId] = useState<string>("");

    async function loadData(): Promise<void> {
        setLoading(true);
        setError("");
        try {
            const [emps, cafs] = await Promise.all([
                getEmployees(),
                getAllCafeterias(),
            ]);
            setEmployees(emps);
            setCafeterias(cafs);
        } catch (err) {
            const apiErr = err as ApiError;
            setError(apiErr?.message || "Could not load employees.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void loadData();
    }, []);

    function getCafeteriaName(emp: EmployeeUser): string {
        if (emp.cafeteriaName) return emp.cafeteriaName;
        if (emp.cafeteriaId == null) return "Unassigned";
        const found = cafeterias.find(
            (c) => Number(c.id) === Number(emp.cafeteriaId)
        );
        return found ? found.name : `Cafeteria #${emp.cafeteriaId}`;
    }

    function resetForm(): void {
        setShowCreateForm(false);
        setEditingEmp(null);
        setFullName("");
        setEmail("");
        setPhone("");
        setPassword("");
        setCafeteriaId("");
    }

    function openCreate(): void {
        resetForm();
        setShowCreateForm(true);
        setError("");
        setSuccess("");
    }

    function openEdit(emp: EmployeeUser): void {
        setShowCreateForm(false);
        setEditingEmp(emp);
        setFullName(emp.fullName || emp.name || "");
        setEmail(emp.email || "");
        setPhone(emp.phone || "");
        setPassword("");
        setCafeteriaId(emp.cafeteriaId != null ? String(emp.cafeteriaId) : "");
        setError("");
        setSuccess("");
    }

    async function handleCreateSubmit(
        event: SyntheticEvent<HTMLFormElement>
    ): Promise<void> {
        event.preventDefault();
        if (!fullName.trim() || !email.trim() || !password || !phone.trim()) {
            setError("Full name, email, phone, and password are required.");
            return;
        }
        if (!email.trim().toLowerCase().endsWith("@emp.com")) {
            setError("Employee email must end with @emp.com.");
            return;
        }
        if (!cafeteriaId) {
            setError("Please choose a cafeteria for the new employee.");
            return;
        }

        setSubmitting(true);
        setError("");
        setSuccess("");

        try {
            const chosenCafId = cafeteriaId ? Number(cafeteriaId) : null;
            const chosenCaf = cafeterias.find((c) => Number(c.id) === chosenCafId);

            await createEmployeeAccount({
                name: fullName.trim(),
                email: email.trim(),
                phone: phone.trim() || undefined,
                password,
                cafeteriaId: chosenCafId,
            });

            logAdminAction({
                category: "EMPLOYEE_CREATE",
                action: "Create Employee",
                targetName: fullName.trim(),
                details: chosenCaf
                    ? `Created employee (${email.trim()}) and assigned to ${chosenCaf.name}`
                    : `Created employee account (${email.trim()})`,
                performedBy: adminName,
            });

            if (chosenCaf) {
                logEmployeeTransfer({
                    employeeEmail: email.trim(),
                    employeeName: fullName.trim(),
                    fromCafeteria: "Unassigned",
                    toCafeteria: chosenCaf.name,
                });
            }

            resetForm();
            setSuccess("Employee created and assigned successfully.");
            await loadData();
        } catch (err) {
            const apiErr = err as ApiError;
            setError(apiErr?.message || "Failed to create employee.");
        } finally {
            setSubmitting(false);
        }
    }

    async function handleUpdateSubmit(
        event: SyntheticEvent<HTMLFormElement>
    ): Promise<void> {
        event.preventDefault();
        if (!editingEmp) return;

        if (!fullName.trim() || !email.trim() || !phone.trim()) {
            setError("Full name, email, and phone are required.");
            return;
        }
        if (!email.trim().toLowerCase().endsWith("@emp.com")) {
            setError("Employee email must end with @emp.com.");
            return;
        }

        setSubmitting(true);
        setError("");
        setSuccess("");

        try {
            const oldCafName = getCafeteriaName(editingEmp);
            const newCafId = cafeteriaId ? Number(cafeteriaId) : null;
            const newCaf = cafeterias.find((c) => Number(c.id) === newCafId);
            const newCafName = newCaf ? newCaf.name : "Unassigned";

            await updateEmployee(editingEmp.id, {
                name: fullName.trim(),
                email: email.trim(),
                phone: phone.trim() || undefined,
                cafeteriaId: newCafId,
            }, editingEmp.cafeteriaId);

            if (oldCafName !== newCafName && newCaf) {
                logAdminAction({
                    category: "EMPLOYEE_TRANSFER",
                    action: "Transfer Employee",
                    targetName: fullName.trim(),
                    details: `Transferred from ${oldCafName} to ${newCafName}`,
                    performedBy: adminName,
                });

                logEmployeeTransfer({
                    employeeId: editingEmp.id,
                    employeeEmail: email.trim(),
                    employeeName: fullName.trim(),
                    fromCafeteria: oldCafName,
                    toCafeteria: newCafName,
                });
            } else {
                logAdminAction({
                    category: "EMPLOYEE_MANAGE",
                    action: "Edit Employee",
                    targetName: fullName.trim(),
                    details: `Updated employee details (${email.trim()})`,
                    performedBy: adminName,
                });
            }

            resetForm();
            setSuccess("Employee updated successfully.");
            await loadData();
        } catch (err) {
            const apiErr = err as ApiError;
            setError(apiErr?.message || "Failed to update employee.");
        } finally {
            setSubmitting(false);
        }
    }

    async function handleConfirmDelete(): Promise<void> {
        if (!confirmDeleteEmp) return;
        const targetId = confirmDeleteEmp.id;
        const targetName =
            confirmDeleteEmp.fullName || confirmDeleteEmp.name || "Employee";

        setError("");
        setSuccess("");
        try {
            await deleteEmployee(targetId);

            logAdminAction({
                category: "EMPLOYEE_MANAGE",
                action: "Delete Employee",
                targetName,
                details: `Deleted employee #${targetId}`,
                performedBy: adminName,
            });

            if (editingEmp?.id === targetId) resetForm();
            if (selectedEmp?.id === targetId) setSelectedEmp(null);
            setConfirmDeleteEmp(null);
            setSuccess("Employee deleted successfully.");
            await loadData();
        } catch (err) {
            const apiErr = err as ApiError;
            setConfirmDeleteEmp(null);
            setError(apiErr?.message || "Failed to delete employee.");
        }
    }

    return (
        <div className="dashboard-content">
            <section className="dashboard-home-card">
                <div className="dashboard-header-row">
                    <div>
                        <span className="dashboard-eyebrow">STAFF & ASSIGNMENTS</span>
                        <h2 className="dashboard-title">Employee Management</h2>
                        <p className="dashboard-subtitle">
                            Create employees, view details, edit info, transfer between cafeterias, or delete accounts.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="dashboard-primary"
                        onClick={openCreate}
                    >
                        + Create Employee
                    </button>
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

                {confirmDeleteEmp && (
                    <DeleteConfirmBanner
                        itemName={
                            confirmDeleteEmp.fullName ||
                            confirmDeleteEmp.name ||
                            "Employee"
                        }
                        onConfirm={() => void handleConfirmDelete()}
                        onCancel={() => setConfirmDeleteEmp(null)}
                    />
                )}

                {selectedEmp && (
                    <div className="dashboard-info-card" style={{ marginBottom: "18px" }}>
                        <div className="dashboard-header-row">
                            <div>
                                <span className="dashboard-eyebrow">EMPLOYEE DETAILS</span>
                                <h3>{selectedEmp.fullName || selectedEmp.name}</h3>
                                <p>
                                    <strong>ID:</strong> #{selectedEmp.id}
                                </p>
                                <p>
                                    <strong>Email:</strong> {selectedEmp.email || "—"}
                                </p>
                                <p>
                                    <strong>Phone:</strong> {selectedEmp.phone || "—"}
                                </p>
                                <p>
                                    <strong>Assigned Cafeteria:</strong>{" "}
                                    {getCafeteriaName(selectedEmp)}
                                </p>
                            </div>
                            <button
                                type="button"
                                className="dashboard-secondary"
                                onClick={() => setSelectedEmp(null)}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                )}

                {(showCreateForm || editingEmp) && (
                    <form
                        onSubmit={
                            showCreateForm
                                ? handleCreateSubmit
                                : handleUpdateSubmit
                        }
                        className="dashboard-form-grid"
                    >
                        <div className="dashboard-field">
                            <label htmlFor="emp-form-name">Full Name</label>
                            <input
                                id="emp-form-name"
                                type="text"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="e.g. Ahmad Ali"
                                required
                            />
                        </div>

                        <div className="dashboard-field">
                            <label htmlFor="emp-form-email">Email</label>
                            <input
                                id="emp-form-email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="name@emp.com"
                                required
                            />
                        </div>

                        <div className="dashboard-field">
                            <label htmlFor="emp-form-phone">Phone Number</label>
                            <input
                                id="emp-form-phone"
                                type="tel"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="0790000000"
                                required
                            />
                        </div>

                        {showCreateForm && (
                            <div className="dashboard-field">
                                <label htmlFor="emp-form-pass">Password</label>
                                <input
                                    id="emp-form-pass"
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter password"
                                    required
                                />
                            </div>
                        )}

                        <div className="dashboard-field">
                            <label htmlFor="emp-form-caf">
                                {showCreateForm
                                    ? "Assign Cafeteria"
                                    : "Assigned Cafeteria (Transfer)"}
                            </label>
                            <select
                                id="emp-form-caf"
                                value={cafeteriaId}
                                onChange={(e) => setCafeteriaId(e.target.value)}
                            >
                                <option value="" disabled={showCreateForm}>
                                    {showCreateForm
                                        ? "-- Choose a cafeteria --"
                                        : "-- Unassigned --"}
                                </option>
                                {cafeterias.map((caf) => (
                                    <option key={String(caf.id)} value={String(caf.id)}>
                                        {caf.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="dashboard-form-actions">
                            <button
                                type="submit"
                                disabled={submitting}
                                className="dashboard-primary"
                            >
                                {submitting
                                    ? "Saving..."
                                    : showCreateForm
                                        ? "Create Employee"
                                        : "Update / Transfer"}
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
                        <p className="dashboard-muted">Loading employees...</p>
                    ) : employees.length === 0 ? (
                        <p className="dashboard-muted">No active employees found.</p>
                    ) : (
                        <table className="dashboard-table">
                            <thead>
                            <tr>
                                <th>ID</th>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Phone</th>
                                <th>Assigned Cafeteria</th>
                                <th>Actions</th>
                            </tr>
                            </thead>
                            <tbody>
                            {employees.map((emp) => (
                                <tr key={String(emp.id)}>
                                    <td>{emp.id}</td>
                                    <td>{emp.fullName || emp.name}</td>
                                    <td>{emp.email || "—"}</td>
                                    <td>{emp.phone || "—"}</td>
                                    <td>
                                        <span className="dashboard-badge">
                                            {getCafeteriaName(emp)}
                                        </span>
                                    </td>
                                    <td className="dashboard-row-actions">
                                        <button
                                            type="button"
                                            className="dashboard-secondary"
                                            onClick={() => setSelectedEmp(emp)}
                                        >
                                            Show
                                        </button>
                                        <button
                                            type="button"
                                            className="dashboard-secondary"
                                            onClick={() => openEdit(emp)}
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            className="dashboard-secondary"
                                            onClick={() => setConfirmDeleteEmp(emp)}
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