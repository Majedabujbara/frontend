import { useEffect, useState, type SyntheticEvent } from "react";
import {
    createCafeteria,
    deleteCafeteria,
    getAllCafeterias,
    updateCafeteria,
    type Cafeteria,
} from "../../api/cafeteriaService.ts";
import { type ApiError } from "../../api/apiClient.ts";
import "../dashboard.css";

export default function CafeteriaManagement() {
    const [cafeterias, setCafeterias] = useState<Cafeteria[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [error, setError] = useState<string>("");
    const [success, setSuccess] = useState<string>("");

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
                await updateCafeteria(editingId, payload);
                setSuccess("Cafeteria updated successfully.");
            } else {
                await createCafeteria(payload);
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

        setError("");
        setSuccess("");
        try {
            await deleteCafeteria(targetId);
            if (editingId === targetId) resetForm();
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
                    Add new campus cafeterias, update contact info, or delete unassigned cafeterias.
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
                    <div role="alert" className="dashboard-alert dashboard-alert-error">
                        <p style={{ margin: "0 0 10px" }}>
                            Are you sure you want to delete{" "}
                            <strong>{confirmDeleteCaf.name}</strong>? This action cannot be undone.
                        </p>
                        <div className="dashboard-actions-row">
                            <button
                                type="button"
                                className="dashboard-primary"
                                onClick={() => void handleConfirmDelete()}
                            >
                                Confirm Delete
                            </button>
                            <button
                                type="button"
                                className="dashboard-secondary"
                                onClick={() => setConfirmDeleteCaf(null)}
                            >
                                Cancel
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