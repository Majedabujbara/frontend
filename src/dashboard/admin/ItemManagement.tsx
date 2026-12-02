import { useEffect, useState, type SyntheticEvent } from "react";
import {
    createItem,
    deleteItem,
    formatItemApiError,
    getAllActiveItems,
    getItemById,
    updateItem,
    type CatalogItem,
} from "../../api/item.ts";
import { logAdminAction } from "../../api/activityHistory.ts";
import { getCurrentUser } from "../../auth/auth.ts";
import "../dashboard.css";

export default function ItemManagement() {
    const user = getCurrentUser();
    const adminName = user?.name || user?.fullName || user?.email || "Admin";

    const [items, setItems] = useState<CatalogItem[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [detailsLoading, setDetailsLoading] = useState<boolean>(false);

    const [error, setError] = useState<string>("");
    const [success, setSuccess] = useState<string>("");

    const [editingId, setEditingId] = useState<number | null>(null);
    const [name, setName] = useState<string>("");
    const [price, setPrice] = useState<string>("");

    const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
    const [confirmDeleteItem, setConfirmDeleteItem] = useState<CatalogItem | null>(
        null
    );

    async function fetchItems(): Promise<void> {
        setLoading(true);
        setError("");
        try {
            const list = await getAllActiveItems();
            setItems(list);
        } catch (err) {
            setError(formatItemApiError(err, "Could not load catalog items."));
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void fetchItems();
    }, []);

    function resetForm(): void {
        setEditingId(null);
        setName("");
        setPrice("");
    }

    function handleEdit(item: CatalogItem): void {
        setEditingId(item.id);
        setName(item.name);
        setPrice(String(item.price));
        setError("");
        setSuccess("");
    }

    async function handleViewDetails(itemId: number): Promise<void> {
        setDetailsLoading(true);
        setError("");
        try {
            const details = await getItemById(itemId);
            setSelectedItem(details);
        } catch (err) {
            setSelectedItem(null);
            setError(formatItemApiError(err, "Failed to load item details."));
        } finally {
            setDetailsLoading(false);
        }
    }

    async function handleSubmit(
        event: SyntheticEvent<HTMLFormElement>
    ): Promise<void> {
        event.preventDefault();
        const trimmedName = name.trim();
        const numericPrice = Number(price);

        if (!trimmedName) {
            setError("Item name is required and cannot be empty.");
            return;
        }
        if (Number.isNaN(numericPrice) || numericPrice <= 0) {
            setError("Item price must be greater than 0.");
            return;
        }

        const isDuplicate = items.some(
            (existing) =>
                existing.active &&
                existing.id !== editingId &&
                existing.name.trim().toLowerCase() === trimmedName.toLowerCase()
        );
        if (isDuplicate) {
            setError(`An active item named "${trimmedName}" already exists.`);
            return;
        }

        setSubmitting(true);
        setError("");
        setSuccess("");

        try {
            if (editingId !== null) {
                const updated = await updateItem(editingId, {
                    name: trimmedName,
                    price: numericPrice,
                });

                logAdminAction({
                    category: "CAFETERIA",
                    action: "Edit Product",
                    targetName: updated.name,
                    details: `Updated item #${editingId} — Price: ${updated.price.toFixed(2)} JOD`,
                    performedBy: adminName,
                });

                if (selectedItem?.id === editingId) {
                    setSelectedItem(updated);
                }
                setSuccess("Product updated successfully.");
            } else {
                const created = await createItem({
                    name: trimmedName,
                    price: numericPrice,
                });

                logAdminAction({
                    category: "CAFETERIA",
                    action: "Create Product",
                    targetName: created.name,
                    details: `Added new product — Price: ${created.price.toFixed(2)} JOD`,
                    performedBy: adminName,
                });

                setSuccess("Product added successfully.");
            }

            resetForm();
            await fetchItems();
        } catch (err) {
            setError(formatItemApiError(err, "Failed to save product."));
        } finally {
            setSubmitting(false);
        }
    }

    async function handleConfirmDelete(): Promise<void> {
        if (!confirmDeleteItem) return;
        const target = confirmDeleteItem;

        setError("");
        setSuccess("");
        try {
            await deleteItem(target.id);

            logAdminAction({
                category: "CAFETERIA",
                action: "Delete Product",
                targetName: target.name,
                details: `Soft-deleted product #${target.id}`,
                performedBy: adminName,
            });

            if (editingId === target.id) resetForm();
            if (selectedItem?.id === target.id) setSelectedItem(null);
            setConfirmDeleteItem(null);
            setSuccess(`"${target.name}" deleted successfully.`);
            await fetchItems();
        } catch (err) {
            setConfirmDeleteItem(null);
            setError(formatItemApiError(err, "Failed to delete product."));
        }
    }

    return (
        <div className="dashboard-content">
            <section className="dashboard-home-card">
                <span className="dashboard-eyebrow">CATALOG MANAGEMENT</span>
                <h2 className="dashboard-title">Menu Items &amp; Products</h2>
                <p className="dashboard-subtitle">
                    Create, update, inspect, or remove active menu items across the catalog.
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

                {confirmDeleteItem && (
                    <div role="alert" className="dashboard-alert dashboard-alert-error">
                        <p style={{ margin: "0 0 10px" }}>
                            Are you sure you want to delete{" "}
                            <strong>{confirmDeleteItem.name}</strong>?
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
                                onClick={() => setConfirmDeleteItem(null)}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                )}

                {selectedItem && (
                    <div className="dashboard-info-card" style={{ marginBottom: "18px" }}>
                        <div className="dashboard-header-row">
                            <div>
                                <span className="dashboard-eyebrow">PRODUCT DETAILS</span>
                                <h3>{selectedItem.name}</h3>
                                <p>
                                    <strong>Item ID:</strong> #{selectedItem.id}
                                </p>
                                <p>
                                    <strong>Price:</strong> {selectedItem.price.toFixed(2)} JOD
                                </p>
                                <p>
                                    <strong>Status:</strong>{" "}
                                    {selectedItem.active ? "Active" : "Inactive"}
                                </p>
                            </div>
                            <button
                                type="button"
                                className="dashboard-secondary"
                                onClick={() => setSelectedItem(null)}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="dashboard-form-grid">
                    <div className="dashboard-field">
                        <label htmlFor="item-name">Product Name</label>
                        <input
                            id="item-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Chicken Burger"
                            required
                        />
                    </div>

                    <div className="dashboard-field">
                        <label htmlFor="item-price">Price (JOD)</label>
                        <input
                            id="item-price"
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={price}
                            onChange={(e) => setPrice(e.target.value)}
                            placeholder="e.g. 2.50"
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
                                    ? "Update Product"
                                    : "Add Product"}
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
                        <p className="dashboard-muted">Loading active products...</p>
                    ) : items.length === 0 ? (
                        <p className="dashboard-muted">No active products found.</p>
                    ) : (
                        <table className="dashboard-table">
                            <thead>
                            <tr>
                                <th>ID</th>
                                <th>Product Name</th>
                                <th>Price</th>
                                <th>Actions</th>
                            </tr>
                            </thead>
                            <tbody>
                            {items.map((item) => (
                                <tr key={item.id}>
                                    <td>{item.id}</td>
                                    <td>{item.name}</td>
                                    <td>{item.price.toFixed(2)} JOD</td>
                                    <td className="dashboard-row-actions">
                                        <button
                                            type="button"
                                            className="dashboard-secondary"
                                            disabled={detailsLoading}
                                            onClick={() => void handleViewDetails(item.id)}
                                        >
                                            Details
                                        </button>
                                        <button
                                            type="button"
                                            className="dashboard-secondary"
                                            onClick={() => handleEdit(item)}
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            className="dashboard-secondary"
                                            onClick={() => setConfirmDeleteItem(item)}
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