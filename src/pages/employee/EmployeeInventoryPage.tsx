import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
    stockApi,
    type StockHistoryRecord,
    type StockResponse,
} from "@/api/stock";
import { useAuth } from "@/auth/AuthContext";

const HISTORY_STORAGE_KEY = "employee_stock_history_v1";

function readStoredHistory(): StockHistoryRecord[] {
    try {
        const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function appendHistoryEntry(entry: StockHistoryRecord) {
    const existing = readStoredHistory();
    const updated = [entry, ...existing];
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
}

export function EmployeeInventoryPage() {
    const { user } = useAuth();

    const [inventory, setInventory] = useState<StockResponse[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [submitting, setSubmitting] = useState<boolean>(false);

    const [itemIdInput, setItemIdInput] = useState<string>("");
    const [quantityInput, setQuantityInput] = useState<string>("");

    const [validationError, setValidationError] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{
        type: "success" | "error";
        message: string;
    } | null>(null);

    const fetchInventory = useCallback(async (signal?: AbortSignal) => {
        setLoading(true);
        try {
            const data = await stockApi.listMyInventory(signal);
            setInventory(data);
        } catch (err) {
            if ((err as { name?: string })?.name === "AbortError") return;
            const message =
                err instanceof Error && err.message
                    ? err.message
                    : "Failed to load inventory items.";
            setFeedback({ type: "error", message });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        fetchInventory(controller.signal);
        return () => controller.abort();
    }, [fetchInventory]);

    const validateForm = (): { itemId: number; initialQuantity: number } | null => {
        const trimmedItemId = itemIdInput.trim();
        const trimmedQuantity = quantityInput.trim();

        if (!trimmedItemId) {
            setValidationError("Item ID is required.");
            return null;
        }

        const parsedItemId = Number(trimmedItemId);
        if (!Number.isInteger(parsedItemId) || parsedItemId < 1) {
            setValidationError("Item ID must be a positive integer (1 or greater).");
            return null;
        }

        if (!trimmedQuantity) {
            setValidationError("Initial quantity is required.");
            return null;
        }

        const parsedQuantity = Number(trimmedQuantity);
        if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
            setValidationError("Quantity must be a positive integer greater than zero.");
            return null;
        }

        setValidationError(null);
        return { itemId: parsedItemId, initialQuantity: parsedQuantity };
    };

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setFeedback(null);

        const validPayload = validateForm();
        if (!validPayload) return;

        setSubmitting(true);
        try {
            const saved = await stockApi.addToMyInventory(validPayload);

            appendHistoryEntry({
                id: `${saved.stockId}-${Date.now()}`,
                stockId: saved.stockId,
                itemId: saved.itemId,
                itemName: saved.itemName,
                quantityAdded: validPayload.initialQuantity,
                resultingQuantity: saved.quantity,
                timestamp: new Date().toISOString(),
            });

            setItemIdInput("");
            setQuantityInput("");
            setValidationError(null);
            setFeedback({
                type: "success",
                message: `Stock updated for "${saved.itemName}" (added ${validPayload.initialQuantity}, current quantity: ${saved.quantity}).`,
            });

            await fetchInventory();
        } catch (err) {
            const message =
                err instanceof Error && err.message
                    ? err.message
                    : "Could not add stock item. Please check the item ID and try again.";
            setFeedback({ type: "error", message });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <section className="space-y-6 p-6">
            <header className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h1 className="text-2xl font-semibold">Employee Inventory Management</h1>
                    <p className="text-sm text-slate-600">
                        Add or replenish stock for your assigned cafeteria. Item prices, names, and deletion are managed by administrators only.
                    </p>
                </div>
                {user?.cafeteriaId != null && (
                    <span className="rounded bg-slate-100 px-3 py-1 text-sm font-medium">
            Cafeteria #{user.cafeteriaId}
          </span>
                )}
            </header>

            {feedback && (
                <div
                    role="alert"
                    className={`rounded border px-4 py-3 text-sm ${
                        feedback.type === "success"
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-rose-300 bg-rose-50 text-rose-800"
                    }`}
                >
                    {feedback.message}
                </div>
            )}

            <form
                onSubmit={handleSubmit}
                noValidate
                className="grid gap-4 rounded-lg border bg-white p-4 shadow-sm sm:grid-cols-3"
            >
                <div>
                    <label htmlFor="stock-item-id" className="block text-sm font-medium">
                        Item ID
                    </label>
                    <input
                        id="stock-item-id"
                        type="number"
                        min={1}
                        step={1}
                        value={itemIdInput}
                        onChange={(e) => {
                            setItemIdInput(e.target.value);
                            if (validationError) setValidationError(null);
                        }}
                        placeholder="e.g. 1"
                        className="mt-1 w-full rounded border px-3 py-2 text-sm"
                    />
                </div>

                <div>
                    <label htmlFor="stock-quantity" className="block text-sm font-medium">
                        Quantity to Add
                    </label>
                    <input
                        id="stock-quantity"
                        type="number"
                        min={1}
                        step={1}
                        value={quantityInput}
                        onChange={(e) => {
                            setQuantityInput(e.target.value);
                            if (validationError) setValidationError(null);
                        }}
                        placeholder="e.g. 10"
                        className="mt-1 w-full rounded border px-3 py-2 text-sm"
                    />
                </div>

                <div className="flex items-end">
                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                    >
                        {submitting ? "Saving..." : "Add / Replenish Stock"}
                    </button>
                </div>

                {validationError && (
                    <p className="col-span-full text-sm font-medium text-rose-700">
                        {validationError}
                    </p>
                )}
            </form>

            <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                        <th className="px-4 py-3">Stock ID</th>
                        <th className="px-4 py-3">Item ID</th>
                        <th className="px-4 py-3">Item Name (Read-Only)</th>
                        <th className="px-4 py-3">Unit Price (Read-Only)</th>
                        <th className="px-4 py-3">Current Quantity</th>
                        <th className="px-4 py-3">Catalog Status</th>
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                    {loading ? (
                        <tr>
                            <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                                Loading inventory...
                            </td>
                        </tr>
                    ) : inventory.length === 0 ? (
                        <tr>
                            <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                                No stock records found for your cafeteria yet.
                            </td>
                        </tr>
                    ) : (
                        inventory.map((row) => (
                            <tr key={row.stockId}>
                                <td className="px-4 py-3">{row.stockId}</td>
                                <td className="px-4 py-3">{row.itemId}</td>
                                <td className="px-4 py-3 font-medium">{row.itemName}</td>
                                <td className="px-4 py-3">{Number(row.itemPrice).toFixed(2)}</td>
                                <td className="px-4 py-3 font-semibold">{row.quantity}</td>
                                <td className="px-4 py-3">
                                    {row.itemActiveInCatalog && row.stockActive ? "Active" : "Inactive"}
                                </td>
                            </tr>
                        ))
                    )}
                    </tbody>
                </table>
            </div>
        </section>
    );
}