import { useCallback, useEffect, useState } from "react";
import { stockApi, type StockHistoryRecord, type StockResponse } from "@/api/stock";

const HISTORY_STORAGE_KEY = "employee_stock_history_v1";

function loadHistoryEntries(): StockHistoryRecord[] {
    try {
        const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export function EmployeeStockHistoryPage() {
    const [entries, setEntries] = useState<StockHistoryRecord[]>(() => loadHistoryEntries());
    const [currentStock, setCurrentStock] = useState<StockResponse[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const syncData = useCallback(async (signal?: AbortSignal) => {
        setLoading(true);
        setError(null);
        setEntries(loadHistoryEntries());
        try {
            const stock = await stockApi.listMyInventory(signal);
            setCurrentStock(stock);
        } catch (err) {
            if ((err as { name?: string })?.name === "AbortError") return;
            setError(
                err instanceof Error && err.message
                    ? err.message
                    : "Failed to synchronize current stock levels."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        syncData(controller.signal);
        return () => controller.abort();
    }, [syncData]);

    const handleClearHistory = () => {
        localStorage.removeItem(HISTORY_STORAGE_KEY);
        setEntries([]);
    };

    return (
        <section className="space-y-6 p-6">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-semibold">Stock History</h1>
                    <p className="text-sm text-slate-600">
                        Review stock replenishment activity alongside live inventory quantities.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => syncData()}
                        className="rounded border px-3 py-2 text-sm font-medium"
                    >
                        Refresh
                    </button>
                    {entries.length > 0 && (
                        <button
                            type="button"
                            onClick={handleClearHistory}
                            className="rounded border border-rose-300 px-3 py-2 text-sm font-medium text-rose-700"
                        >
                            Clear Log
                        </button>
                    )}
                </div>
            </header>

            {error && (
                <div role="alert" className="rounded border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                    {error}
                </div>
            )}

            <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                        <th className="px-4 py-3">Time</th>
                        <th className="px-4 py-3">Item</th>
                        <th className="px-4 py-3">Quantity Added</th>
                        <th className="px-4 py-3">Resulting Quantity</th>
                        <th className="px-4 py-3">Live Stock Quantity</th>
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                    {entries.length === 0 ? (
                        <tr>
                            <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                                {loading
                                    ? "Loading stock history..."
                                    : "No stock changes recorded yet. Add stock from the Inventory page to log entries here."}
                            </td>
                        </tr>
                    ) : (
                        entries.map((entry) => {
                            const liveItem = currentStock.find((s) => s.itemId === entry.itemId);
                            return (
                                <tr key={entry.id}>
                                    <td className="px-4 py-3 text-slate-600">
                                        {new Date(entry.timestamp).toLocaleString()}
                                    </td>
                                    <td className="px-4 py-3 font-medium">
                                        {entry.itemName} (#{entry.itemId})
                                    </td>
                                    <td className="px-4 py-3 font-semibold text-emerald-700">
                                        +{entry.quantityAdded}
                                    </td>
                                    <td className="px-4 py-3">{entry.resultingQuantity}</td>
                                    <td className="px-4 py-3">
                                        {liveItem ? liveItem.quantity : entry.resultingQuantity}
                                    </td>
                                </tr>
                            );
                        })
                    )}
                    </tbody>
                </table>
            </div>
        </section>
    );
}