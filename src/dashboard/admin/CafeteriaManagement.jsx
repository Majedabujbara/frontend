import { useEffect, useMemo, useState } from "react";
import { cafeteriaService } from "../../api/cafeteriaService.js";

/**
 * @typedef {Object} Cafeteria
 * @property {number=} cafeteriaId
 * @property {number=} id
 * @property {string} name
 * @property {string} phone
 * @property {string=} createdAt
 */

function getCafId(caf) {
    return caf?.cafeteriaId ?? caf?.id;
}

function formatDate(value) {
    if (!value) return "—";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
        ? String(value)
        : parsed.toLocaleDateString();
}

export default function CafeteriaManagement() {
    /** @type {[Cafeteria[], Function]} */
    const [cafeterias, setCafeterias] = useState([]);
    const [query, setQuery] = useState("");
    const [loading, setLoading] = useState(true);
    const [modal, setModal] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [notice, setNotice] = useState("");
    const [error, setError] = useState("");

    function toast(text) {
        setNotice(text);
        window.setTimeout(() => setNotice(""), 2400);
    }

    async function reloadCafeterias() {
        setLoading(true);
        try {
            const data = await cafeteriaService.getAllCafeterias();
            setCafeterias(Array.isArray(data) ? data : []);
            setError("");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        let active = true;

        void (async () => {
            try {
                const data = await cafeteriaService.getAllCafeterias();
                if (!active) return;
                setCafeterias(Array.isArray(data) ? data : []);
                setError("");
            } catch (err) {
                if (!active) return;
                setError(err.message);
            } finally {
                if (active) setLoading(false);
            }
        })();

        return () => {
            active = false;
        };
    }, []);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return cafeterias.filter((c) =>
            `${c.name ?? ""} ${c.phone ?? ""} ${getCafId(c) ?? ""}`
                .toLowerCase()
                .includes(q)
        );
    }, [cafeterias, query]);

    async function openDetailsModal(caf) {
        const id = getCafId(caf);
        setModal({ type: "details", item: caf });
        try {
            const fresh = await cafeteriaService.getCafeteriaById(id);
            if (fresh) {
                setModal({ type: "details", item: fresh });
            }
        } catch {
            // Keep current item if detail fetch fails
        }
    }

    async function handleSave(event) {
        event.preventDefault();
        if (submitting) return;

        const formData = new FormData(event.currentTarget);
        const name = String(formData.get("name") ?? "").trim();
        const phone = String(formData.get("phone") ?? "").trim();

        if (!name || !phone) {
            setError("Cafeteria name and phone number are required.");
            return;
        }

        setSubmitting(true);
        setError("");

        try {
            if (modal.type === "edit" && modal.item) {
                await cafeteriaService.updateCafeteria(getCafId(modal.item), {
                    name,
                    phone,
                });
                toast("Cafeteria updated");
            } else {
                await cafeteriaService.createCafeteria({ name, phone });
                toast("Cafeteria created");
            }
            setModal(null);
            await reloadCafeterias();
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    async function handleDelete() {
        if (!modal?.item || submitting) return;
        setSubmitting(true);
        setError("");

        try {
            await cafeteriaService.deleteCafeteria(getCafId(modal.item));
            setModal(null);
            toast("Cafeteria deleted");
            await reloadCafeterias();
        } catch (err) {
            setModal(null);
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <>
            <div className="dashboard-heading">
                <div>
                    <span className="dashboard-eyebrow">LUQMATNA ADMIN</span>
                    <h1>Cafeteria Management</h1>
                    <p>Create, view, update, and remove university cafeterias.</p>
                </div>

                <button
                    className="dashboard-primary"
                    onClick={() => {
                        setError("");
                        setModal({ type: "create" });
                    }}
                >
                    + Add Cafeteria
                </button>
            </div>

            {error && (
                <p
                    role="alert"
                    style={{
                        marginBottom: 16,
                        padding: "11px 14px",
                        borderRadius: 10,
                        background: "#fff3f1",
                        border: "1px solid #edc8c2",
                        color: "#bb4c3b",
                        fontSize: 13,
                    }}
                >
                    {error}
                </p>
            )}

            <section className="dashboard-table-card">
                <div className="dashboard-table-header">
                    <div>
                        <h2>All Cafeterias</h2>
                        <p>Registered cafeteria branches on campus</p>
                    </div>

                    <label className="dashboard-search">
                        <input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search by name or phone..."
                            aria-label="Search cafeterias"
                        />
                    </label>
                </div>

                <div className="dashboard-table-scroll">
                    <table className="dashboard-table">
                        <thead>
                        <tr>
                            <th>ID</th>
                            <th>Cafeteria Name</th>
                            <th>Phone</th>
                            <th>Created At</th>
                            <th>Actions</th>
                        </tr>
                        </thead>
                        <tbody>
                        {loading ? (
                            <tr>
                                <td className="dashboard-empty" colSpan="5">
                                    Loading cafeterias...
                                </td>
                            </tr>
                        ) : filtered.length ? (
                            filtered.map((caf) => {
                                const id = getCafId(caf);
                                return (
                                    <tr key={id}>
                                        <td>#{id}</td>
                                        <td>
                                            <strong>{caf.name}</strong>
                                        </td>
                                        <td>{caf.phone || "—"}</td>
                                        <td>{formatDate(caf.createdAt)}</td>
                                        <td>
                                            <div className="dashboard-actions">
                                                <button
                                                    className="dashboard-secondary"
                                                    onClick={() => openDetailsModal(caf)}
                                                >
                                                    Details
                                                </button>
                                                <button
                                                    className="dashboard-secondary"
                                                    onClick={() => {
                                                        setError("");
                                                        setModal({ type: "edit", item: caf });
                                                    }}
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    className="dashboard-danger"
                                                    onClick={() => {
                                                        setError("");
                                                        setModal({ type: "delete", item: caf });
                                                    }}
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td className="dashboard-empty" colSpan="5">
                                    No cafeterias found.
                                </td>
                            </tr>
                        )}
                        </tbody>
                    </table>
                </div>

                <div className="dashboard-table-footer">
                    Showing {filtered.length} of {cafeterias.length} cafeterias
                </div>
            </section>

            {modal && (
                <div
                    className="dashboard-overlay"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) setModal(null);
                    }}
                >
                    <section className="dashboard-modal" role="dialog" aria-modal="true">
                        <header className="dashboard-modal-header">
                            <div>
                                <h2>
                                    {modal.type === "create"
                                        ? "Add Cafeteria"
                                        : modal.type === "edit"
                                            ? "Edit Cafeteria"
                                            : modal.type === "details"
                                                ? "Cafeteria Details"
                                                : "Delete Cafeteria"}
                                </h2>
                                <p>
                                    {modal.type === "delete"
                                        ? "This action cannot be undone."
                                        : modal.type === "details"
                                            ? "Registered cafeteria information."
                                            : "Enter cafeteria details below."}
                                </p>
                            </div>
                            <button
                                className="dashboard-close"
                                aria-label="Close"
                                onClick={() => setModal(null)}
                            >
                                ×
                            </button>
                        </header>

                        {modal.type === "details" ? (
                            <>
                                <div className="dashboard-modal-body">
                                    <div className="dashboard-detail-row">
                                        <span>Cafeteria ID</span>
                                        <strong>#{getCafId(modal.item)}</strong>
                                    </div>
                                    <div className="dashboard-detail-row">
                                        <span>Cafeteria Name</span>
                                        <strong>{modal.item?.name}</strong>
                                    </div>
                                    <div className="dashboard-detail-row">
                                        <span>Phone Number</span>
                                        <strong>{modal.item?.phone || "—"}</strong>
                                    </div>
                                    <div className="dashboard-detail-row">
                                        <span>Created At</span>
                                        <strong>{formatDate(modal.item?.createdAt)}</strong>
                                    </div>
                                </div>
                                <div className="dashboard-modal-footer">
                                    <button
                                        className="dashboard-primary"
                                        onClick={() => setModal(null)}
                                    >
                                        Close
                                    </button>
                                </div>
                            </>
                        ) : modal.type === "delete" ? (
                            <>
                                <div className="dashboard-modal-body">
                                    <p className="dashboard-confirm-copy">
                                        Are you sure you want to delete{" "}
                                        <strong>{modal.item?.name}</strong>?
                                    </p>
                                </div>
                                <div className="dashboard-modal-footer">
                                    <button
                                        className="dashboard-secondary"
                                        onClick={() => setModal(null)}
                                        disabled={submitting}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        className="dashboard-danger"
                                        onClick={handleDelete}
                                        disabled={submitting}
                                    >
                                        {submitting ? "Deleting..." : "Delete"}
                                    </button>
                                </div>
                            </>
                        ) : (
                            <form className="dashboard-modal-body" onSubmit={handleSave}>
                                <label className="dashboard-field">
                                    Cafeteria Name
                                    <input
                                        name="name"
                                        defaultValue={modal.item?.name ?? ""}
                                        placeholder="e.g. Engineering Cafeteria"
                                        required
                                    />
                                </label>

                                <label className="dashboard-field">
                                    Phone Number
                                    <input
                                        name="phone"
                                        type="tel"
                                        defaultValue={modal.item?.phone ?? ""}
                                        placeholder="e.g. 065000002"
                                        required
                                    />
                                </label>

                                <div className="dashboard-modal-footer">
                                    <button
                                        type="button"
                                        className="dashboard-secondary"
                                        onClick={() => setModal(null)}
                                        disabled={submitting}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="dashboard-primary"
                                        disabled={submitting}
                                    >
                                        {submitting
                                            ? "Saving..."
                                            : modal.type === "edit"
                                                ? "Save Changes"
                                                : "Create"}
                                    </button>
                                </div>
                            </form>
                        )}
                    </section>
                </div>
            )}

            {notice && (
                <div className="dashboard-toast" role="status">
                    {notice}
                </div>
            )}
        </>
    );
}