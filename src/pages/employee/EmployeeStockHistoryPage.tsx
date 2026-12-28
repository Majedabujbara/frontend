import { useCallback, useEffect, useState } from "react";
import {
    ingredientsApi,
    type IngredientStockUpdateLog,
} from "@/api/ingredients";
import {
    inventoryApi,
    type StockRecord,
    type StockUpdateHistoryItem,
} from "@/api/inventory";
import { useCurrentUser } from "@/auth/AuthContext";

export function EmployeeStockHistoryPage() {
    const user = useCurrentUser();
    const [entries, setEntries] = useState<StockUpdateHistoryItem[]>([]);
    const [currentStock, setCurrentStock] = useState<StockRecord[]>([]);
    const [ingredientLogs, setIngredientLogs] = useState<IngredientStockUpdateLog[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const syncData = useCallback(async (signal?: AbortSignal) => {
        setLoading(true);
        setError(null);
        try {
            const [historyRows, stockRows, ingLogs] = await Promise.all([
                inventoryApi.history(signal),
                inventoryApi.list(signal),
                user.cafeteriaId != null
                    ? ingredientsApi.cafeteriaAuditLogs(user.cafeteriaId, signal)
                    : Promise.resolve([]),
            ]);
            setEntries([...new Map(historyRows.map((entry) => [entry.stockUpdateId, entry])).values()]);
            setCurrentStock(stockRows);
            setIngredientLogs(Array.isArray(ingLogs) ? [...new Map(ingLogs.map((log) => [log.movementId, log])).values()] : []);
        } catch (err) {
            if ((err as { name?: string })?.name === "AbortError") return;
            setError(
                err instanceof Error && err.message
                    ? err.message
                    : "Failed to load stock history.",
            );
        } finally {
            setLoading(false);
        }
    }, [user.cafeteriaId]);

    useEffect(() => {
        const controller = new AbortController();
        void syncData(controller.signal);
        return () => controller.abort();
    }, [syncData]);

    const hasDiscarded = ingredientLogs.some((log) => (log.discardedQuantity ?? 0) > 0);

    return (
        <section className="space-y-8 p-6">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-semibold">Stock History</h1>
                    <p className="text-sm text-slate-600">
                        Review persisted stock replenishment history alongside live inventory quantities.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => void syncData()}
                    className="cursor-pointer rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                    Refresh
                </button>
            </header>

            {error && (
                <div
                    role="alert"
                    className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                >
                    {error}
                </div>
            )}

            <div className="overflow-x-auto">
                <table className="min-w-full border-collapse divide-y divide-slate-200 text-left text-sm">
                    <thead className="text-xs font-semibold uppercase text-slate-600">
                    <tr>
                        <th className="px-4 py-3">Time</th>
                        <th className="px-4 py-3">Item</th>
                        <th className="px-4 py-3">Employee</th>
                        <th className="px-4 py-3">Previous</th>
                        <th className="px-4 py-3">Added</th>
                        <th className="px-4 py-3">New Total</th>
                        <th className="px-4 py-3">Live Quantity</th>
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                    {entries.length === 0 ? (
                        <tr>
                            <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                                {loading
                                    ? "Loading stock history..."
                                    : "No stock replenishment history recorded yet."}
                            </td>
                        </tr>
                    ) : (
                        entries.map((entry) => {
                            const liveItem = currentStock.find((s) => s.stockId === entry.stockId);
                            return (
                                <tr key={entry.stockUpdateId} className="transition-colors hover:bg-slate-50/70">
                                    <td className="px-4 py-3 text-slate-600">
                                        {new Date(entry.updatedAt).toLocaleString()}
                                    </td>
                                    <td className="px-4 py-3 font-medium text-slate-900">
                                        {entry.itemName} (#{entry.itemId})
                                    </td>
                                    <td className="px-4 py-3 text-slate-700">{entry.employeeName}</td>
                                    <td className="px-4 py-3 text-slate-700">{entry.previousQuantity}</td>
                                    <td className="px-4 py-3 font-semibold text-emerald-700">
                                        +{entry.addedQuantity}
                                    </td>
                                    <td className="px-4 py-3 text-slate-700">{entry.newQuantity}</td>
                                    <td className="px-4 py-3 font-semibold text-slate-900">
                                        {liveItem ? liveItem.quantity : entry.newQuantity}
                                    </td>
                                </tr>
                            );
                        })
                    )}
                    </tbody>
                </table>
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
                <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                        Cafeteria Ingredient Stock Updates (Read-Only)
                    </h2>
                    <p className="text-xs text-slate-500">
                        Audit log for this cafeteria's ingredients only. Editing or deleting logs is not permitted.
                    </p>
                </div>

                <div className="overflow-x-auto">
                    <table className="min-w-full border-collapse divide-y divide-slate-200 text-left text-sm">
                        <thead className="text-xs font-semibold uppercase text-slate-600">
                        <tr>
                            <th className="px-3 py-2">Time</th>
                            <th className="px-3 py-2">Ingredient</th>
                            <th className="px-3 py-2">Action</th>
                            <th className="px-3 py-2">Before</th>
                            <th className="px-3 py-2">After</th>
                            <th className="px-3 py-2">Unit</th>
                                    {hasDiscarded && <th className="px-3 py-2">Discarded</th>}
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                        {ingredientLogs.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-3 py-5 text-center text-slate-500">
                                    {loading
                                        ? "Loading ingredient audit log..."
                                        : "No ingredient stock updates recorded yet."}
                                </td>
                            </tr>
                        ) : (
                            ingredientLogs.map((log) => (
                                <tr key={log.movementId} className="hover:bg-slate-50/70">
                                    <td className="px-3 py-2 text-slate-600">
                                        {new Date(log.updatedAt).toLocaleString()}
                                    </td>
                                    <td className="px-3 py-2 font-medium text-slate-900">
                                        {log.ingredientName} (#{log.ingredientId})
                                    </td>
                                    <td className="px-3 py-2 font-semibold text-slate-800">{log.movementType}</td>
                                    <td className="px-3 py-2 text-slate-700">{log.previousQuantity}</td>
                                    <td className="px-3 py-2 font-semibold text-slate-900">{log.newQuantity}</td>
                                    <td className="px-3 py-2 text-slate-600">{log.unit}</td>
                                    {hasDiscarded && (
                                        <td className="px-3 py-2 font-semibold text-rose-700 tabular-nums">
                                            {(log.discardedQuantity ?? 0) > 0 ? log.discardedQuantity : "—"}
                                        </td>
                                    )}
                                </tr>
                            ))
                        )}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    );
}