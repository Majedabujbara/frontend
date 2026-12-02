import { useEffect, useState, type SyntheticEvent } from "react";
import {
    createCafeteria,
    deleteCafeteria,
    getAllCafeterias,
    getCafeteriaById,
    updateCafeteria,
    type Cafeteria,
} from "../../api/cafeteriaService.ts";
import { logAdminAction } from "../../api/activityHistory.ts";
import { getCurrentUser } from "../../auth/auth.ts";
import { type ApiError } from "../../api/apiClient.ts";
import DeleteConfirmBanner from "./DeleteConfirmBanner.tsx";
import "../dashboard.css";

export default function CafeteriaManagement() {
    const user = getCurrentUser();
    const adminName =
        user?.name || user?.fullName || user?.email || "Admin";

    const [cafeterias, setCafeterias] = useState<Cafeteria[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [error, setError] = useState<string>("");
    const [success, setSuccess] = useState<string>("");

    const [selectedCaf, setSelectedCaf] = useState<Cafeteria | null>(null);
    const [loadingDetails, setLoadingDetails] = useState<boolean>(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [name, setName] = useState<string>("");
    const [phone, setPhone] = useState<string>("");
    const [confirmDeleteCaf, setConfirmDeleteCaf] = useState<Cafeteria | null>(
        null
    );

    async function fetchCafeterias(): Promise<void> {
        setLoading(true);
        setError("");
        try {
            const list = await getAllCafeterias();
            setCafeterias(list);
        } catch (err) {
            const apiErr = err as ApiError;
            setError(apiErr?.message || "Could not load cafeterias.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void fetchCafeterias();
    }, []);

    // Shows the list data at once, then loads the details (with employees).
    async function handleShow(cafeteria: Cafeteria): Promise<void> {
        setSelectedCaf(cafeteria);
        setLoadingDetails(true);
        try {
            const details = await getCafeteriaById(cafeteria.id);
            setSelectedCaf((current) =>
                current?.id === cafeteria.id ? details : current
            );
        } catch (err) {
            const apiErr = err as ApiError;
            setError(apiErr?.message || "Could not load cafeteria details.");
        } finally {
            setLoadingDetails(false);
        }
    }

    function resetForm(): void {
        setEditingId(null);
        setName("");
        setPhone("");
    }

    function handleEdit(cafeteria: Cafeteria): void {
        setEditingId(cafeteria.id);
        setName(cafeteria.name || "");
        setPhone(cafeteria.phone || "");
        setError("");
        setSuccess("");
    }

    async function handleSubmit(
        event: SyntheticEvent<HTMLFormElement>
    ): Promise<void> {
        event.preventDefault();
        const trimmedName = name.trim();
        const trimmedPhone = phone.trim();

        if (!trimmedName) {
            setError("Cafeteria name is required.");
            return;
        }
        if (!trimmedPhone) {
            setError("Cafeteria phone number is required.");
            return;
        }

        setSubmitting(true);
        setError("");
        setSuccess("");

        try {
            const payload = {
                name: trimmedName,
                phone: trimmedPhone,
            };

            if (editingId !== null) {
                const previousCaf = cafeterias.find((c) => c.id === editingId);
                await updateCafeteria(editingId, payload);

                logAdminAction({
                    category: "CAFETERIA",
                    action: "Edit Cafeteria",
                    targetName: trimmedName,
                    details:
                        previousCaf && previousCaf.name !== trimmedName
                            ? `Renamed from "${previousCaf.name}" to "${trimmedName}" (Phone: ${trimmedPhone})`
                            : `Updated cafeteria details (Phone: ${trimmedPhone})`,
                    performedBy: adminName,
                });

                setSuccess("Cafeteria updated successfully.");
            } else {
                await createCafeteria(payload);

                logAdminAction({
                    category: "CAFETERIA",
                    action: "Create Cafeteria",
                    targetName: trimmedName,
                    details: `Created new cafeteria (Phone: ${trimmedPhone})`,
                    performedBy: adminName,
                });

                setSuccess("Cafeteria created successfully.");
            }

            resetForm();
            await fetchCafeterias();
        } catch (err) {
            const apiErr = err as ApiError;
            setError(apiErr?.message || "Failed to save cafeteria.");
        } finally {
            setSubmitting(false);
        }
    }

    async function handleConfirmDelete(): Promise<void> {
        if (!confirmDeleteCaf) return;
        const targetId = confirmDeleteCaf.id;
        const targetName = confirmDeleteCaf.name;
        const targetPhone = confirmDeleteCaf.phone;

        setError("");
        setSuccess("");
        try {
            await deleteCafeteria(targetId);

            logAdminAction({
                category: "CAFETERIA",
                action: "Delete Cafeteria",
                targetName,
                details: `Deleted cafeteria #${targetId}${
                    targetPhone ? ` (Phone: ${targetPhone})` : ""
                }`,
                performedBy: adminName,
            });

            if (editingId === targetId) resetForm();
            if (selectedCaf?.id === targetId) setSelectedCaf(null);
            setConfirmDeleteCaf(null);
            setSuccess("Cafeteria deleted successfully.");
            await fetchCafeterias();
        } catch (err) {
            const apiErr = err as ApiError;
            setConfirmDeleteCaf(null);
            if (apiErr?.status === 409) {
                setError(
                    apiErr.message ||
                    "Cannot delete this cafeteria because employees or records are still assigned to it."
                );
            } else {
                setError(apiErr?.message || "Failed to delete cafeteria.");
            }
        }
    }

    return (
        <div className="dashboard-content">
            <section className="dashboard-home-card">
                <span className="dashboard-eyebrow">CAFETERIAS</span>
                <h2 className="dashboard-title">Cafeteria Management</h2>
                <p className="dashboard-subtitle">
                    Add new campus cafeterias, view details and staff, update contact info, or delete cafeterias.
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

                {confirmDeleteCaf && (
                    <DeleteConfirmBanner
                        itemName={confirmDeleteCaf.name}
                        warning="All employees assigned to this cafeteria will be deleted too, and they will be signed out."
                        onConfirm={() => void handleConfirmDelete()}
                        onCancel={() => setConfirmDeleteCaf(null)}
                    />
                )}

                {selectedCaf && (
                    <div className="dashboard-info-card" style={{ marginBottom: "18px" }}>
                        <div className="dashboard-header-row">
                            <div>
                                <span className="dashboard-eyebrow">CAFETERIA DETAILS</span>
                                <h3>{selectedCaf.name}</h3>
                                <p>
                                    <strong>ID:</strong> #{selectedCaf.id}
                                </p>
                                <p>
                                    <strong>Phone:</strong> {selectedCaf.phone || "—"}
                                </p>
                                {selectedCaf.createdAt && (
                                    <p>
                                        <strong>Created:</strong>{" "}
                                        {new Date(selectedCaf.createdAt).toLocaleDateString()}
                                    </p>
                                )}
                                <p style={{ marginBottom: "6px" }}>
                                    <strong>Employees:</strong>{" "}
                                    {loadingDetails
                                        ? "Loading..."
                                        : selectedCaf.employees?.length ?? 0}
                                </p>
                                {!loadingDetails &&
                                    (selectedCaf.employees?.length ?? 0) > 0 && (
                                        <ul style={{ margin: 0, paddingLeft: "18px" }}>
                                            {selectedCaf.employees?.map((emp) => (
                                                <li key={emp.id}>
                                                    {emp.fullName} · {emp.email}
                                                    {emp.phone ? ` · ${emp.phone}` : ""}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                            </div>
                            <button
                                type="button"
                                className="dashboard-secondary"
                                onClick={() => setSelectedCaf(null)}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="dashboard-form-grid">
                    <div className="dashboard-field">
                        <label htmlFor="caf-name">Cafeteria Name</label>
                        <input
                            id="caf-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Engineering Cafeteria"
                            required
                        />
                    </div>

                    <div className="dashboard-field">
                        <label htmlFor="caf-phone">Phone Number</label>
                        <input
                            id="caf-phone"
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="e.g. 0790000001"
                            required
                        />
                    </div>

                    <div className="dashboard-form-actions">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="dashboard-primary"
                        >
                            {submitting
                                ? "Saving..."
                                : editingId !== null
                                    ? "Update Cafeteria"
                                    : "Add Cafeteria"}
                        </button>
                        {editingId !== null && (
                            <button
                                type="button"
                                className="dashboard-secondary"
                                onClick={resetForm}
                            >
                                Cancel
                            </button>
                        )}
                    </div>
                </form>

                <div className="dashboard-table-wrap">
                    {loading ? (
                        <p className="dashboard-muted">Loading cafeterias...</p>
                    ) : cafeterias.length === 0 ? (
                        <p className="dashboard-muted">No cafeterias found.</p>
                    ) : (
                        <table className="dashboard-table">
                            <thead>
                            <tr>
                                <th>ID</th>
                                <th>Name</th>
                                <th>Phone</th>
                                <th>Created</th>
                                <th>Actions</th>
                            </tr>
                            </thead>
                            <tbody>
                            {cafeterias.map((caf) => (
                                <tr key={String(caf.id)}>
                                    <td>{caf.id}</td>
                                    <td>{caf.name}</td>
                                    <td>{caf.phone || "—"}</td>
                                    <td>
                                        {caf.createdAt
                                            ? new Date(caf.createdAt).toLocaleDateString()
                                            : "—"}
                                    </td>
                                    <td className="dashboard-row-actions">
                                        <button
                                            type="button"
                                            className="dashboard-secondary"
                                            onClick={() => void handleShow(caf)}
                                        >
                                            Show
                                        </button>
                                        <button
                                            type="button"
                                            className="dashboard-secondary"
                                            onClick={() => handleEdit(caf)}
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            className="dashboard-secondary"
                                            onClick={() => setConfirmDeleteCaf(caf)}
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