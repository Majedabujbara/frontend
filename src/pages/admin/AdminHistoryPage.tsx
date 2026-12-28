import { useCallback, useEffect, useState } from "react";
import { historyStore } from "@/app/history";
import {
    ingredientsApi,
    type IngredientStockUpdateLog,
} from "@/api/ingredients";
import { useCurrentUser } from "@/auth/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Spinner } from "@/components/ui/Spinner";
import { errorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";

const ACTION_TYPES = [
    "ALL",
    "CENTRAL_ADJUSTMENT",
    "TRANSFER_OUT",
    "TRANSFER_IN",
    "ORDER_DEDUCTION",
    "ORDER_CANCEL_RESTORE",
] as const;

function actionButtonStyle(action: string): string {
    switch (action) {
        case "CREATE":
        case "PRODUCT_ADDED":
        case "MENU_ITEM_ADDED":
        case "MENU_ITEMS_ADDED":
        case "INGREDIENT_PULLED":
        case "INGREDIENT_RESTORED":
        case "STOCK_UPDATED":
        case "STOCK_PULLED":
        case "CENTRAL_ADJUSTMENT":
        case "TRANSFER_IN":
        case "ORDER_CANCEL_RESTORE":
            return "border-emerald-200 bg-emerald-50 text-emerald-700";
        case "ASSIGN":
        case "CAFETERIA_REASSIGNED":
        case "VIEW_PROFILE":
            return "border-sky-200 bg-sky-50 text-sky-700";
        case "UPDATE":
        case "PASSWORD":
        case "TRANSFER_OUT":
        case "ORDER_DEDUCTION":
            return "border-amber-200 bg-amber-50 text-amber-800";
        case "LOGIN":
            return "border-indigo-200 bg-indigo-50 text-indigo-700";
        case "DELETE":
        case "MENU_ITEM_REMOVED":
        case "INGREDIENT_DISABLED":
            return "border-rose-200 bg-rose-50 text-rose-700";
        default:
            return "border-sky-200 bg-sky-50 text-sky-700";
    }
}

export function AdminHistoryPage() {
    const user = useCurrentUser();
    const isAdmin = user.role === "ADMIN";
    const isEmployee = user.role === "EMPLOYEE";
    const [activeTab, setActiveTab] = useState<"admin" | "employee" | "ingredients">(
        isAdmin ? "employee" : "employee",
    );

    // Sprint 6 Task 08: Read-only INGREDIENT_STOCK_UPDATES audit log for Admin
    const [ingredientLogs, setIngredientLogs] = useState<IngredientStockUpdateLog[]>([]);
    const [ingLogsLoading, setIngLogsLoading] = useState(false);
    const [ingLogsError, setIngLogsError] = useState<string | null>(null);
    const [cafeteriaFilter, setCafeteriaFilter] = useState("");
    const [actionTypeFilter, setActionTypeFilter] = useState<string>("ALL");
    const [fromDateFilter, setFromDateFilter] = useState("");
    const [toDateFilter, setToDateFilter] = useState("");

    const loadIngredientAuditLogs = useCallback(async (signal?: AbortSignal) => {
        if (!isAdmin) return;
        setIngLogsLoading(true);
        setIngLogsError(null);
        try {
            const rows = await ingredientsApi.adminAuditLogs(signal);
            if (signal?.aborted) return;
            setIngredientLogs(Array.isArray(rows) ? rows : []);
        } catch (err) {
            if ((err as { name?: string })?.name === "AbortError") return;
            setIngLogsError(errorMessage(err));
        } finally {
            setIngLogsLoading(false);
        }
    }, [isAdmin]);

    useEffect(() => {
        if (!isAdmin || activeTab !== "ingredients") return;
        const controller = new AbortController();
        void loadIngredientAuditLogs(controller.signal);
        return () => controller.abort();
    }, [isAdmin, activeTab, loadIngredientAuditLogs]);

    // The backend returns the full history, so the filters run here.
    // Dedupe by movementId defensively: duplicate ids would break React row keys.
    const uniqueIngredientLogs = [...new Map(ingredientLogs.map((log) => [log.movementId, log])).values()];
    const visibleIngredientLogs = uniqueIngredientLogs.filter((log) => {
        const day = log.updatedAt.slice(0, 10);
        return (
            (!cafeteriaFilter.trim() || log.cafeteriaId === Number(cafeteriaFilter)) &&
            (actionTypeFilter === "ALL" || log.movementType === actionTypeFilter) &&
            (!fromDateFilter || day >= fromDateFilter) &&
            (!toDateFilter || day <= toDateFilter)
        );
    });

    const hasDiscarded = visibleIngredientLogs.some((log) => (log.discardedQuantity ?? 0) > 0);

    const adminEntries = historyStore.getAdminEntries();
    const allEmployeeAndCafeteriaEntries = historyStore.getEmployeeEntries();

    const visibleEmployeeEntries = isAdmin
        ? allEmployeeAndCafeteriaEntries
        : isEmployee
            ? allEmployeeAndCafeteriaEntries.filter((entry) => {
                const sameId = entry.employeeId === user.id;
                const sameEmail =
                    Boolean(entry.employeeEmail) &&
                    Boolean(user.email) &&
                    entry.employeeEmail.trim().toLowerCase() === user.email.trim().toLowerCase();
                return sameId || sameEmail;
            })
            : [];

    return (
        <>
            <PageHeader
                title="History"
                description={
                    isAdmin
                        ? "All staff & cafeteria history, ingredient audit logs, and administrative operations, preserved after soft deletion."
                        : "Your personal activity and stock updates log, preserved after transfers or soft deletion."
                }
            />

            {isAdmin && (
                <div className="mb-5 flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        variant={activeTab === "employee" ? "primary" : "secondary"}
                        onClick={() => setActiveTab("employee")}
                    >
                        Staff & cafeteria history ({allEmployeeAndCafeteriaEntries.length})
                    </Button>
                    <Button
                        type="button"
                        variant={activeTab === "admin" ? "primary" : "secondary"}
                        onClick={() => setActiveTab("admin")}
                    >
                        Admin actions ({adminEntries.length})
                    </Button>
                    <Button
                        type="button"
                        variant={activeTab === "ingredients" ? "primary" : "secondary"}
                        onClick={() => {
                            setActiveTab("ingredients");
                            setCafeteriaFilter("");
                            setActionTypeFilter("ALL");
                            setFromDateFilter("");
                            setToDateFilter("");
                        }}
                    >
                        Ingredient stock updates ({ingredientLogs.length})
                    </Button>
                </div>
            )}

            {isAdmin && activeTab === "ingredients" ? (
                <div className="space-y-4 rounded-2xl border border-(--line) bg-white p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-base font-semibold text-ink">
                                Ingredient Stock Updates Audit Log (Read-Only)
                            </h2>
                            <p className="text-xs text-muted">
                                Filter by cafeteria ID, action type, or date range. Audit records cannot be edited or deleted.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => void loadIngredientAuditLogs()}
                            disabled={ingLogsLoading}
                        >
                            Refresh
                        </Button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-4">
                        <div>
                            <label className="mb-1 block text-xs font-medium text-muted">Cafeteria ID</label>
                            <input
                                type="number"
                                min="1"
                                value={cafeteriaFilter}
                                onChange={(e) => setCafeteriaFilter(e.target.value)}
                                placeholder="All cafeterias"
                                className="w-full rounded-xl border border-(--line) bg-white px-3 py-2 text-sm text-ink"
                            />
                        </div>
                        <div>
                            <label className="mb-1 block text-xs font-medium text-muted">Action Type</label>
                            <select
                                value={actionTypeFilter}
                                onChange={(e) => setActionTypeFilter(e.target.value)}
                                className="w-full rounded-xl border border-(--line) bg-white px-3 py-2 text-sm text-ink"
                            >
                                {ACTION_TYPES.map((type) => (
                                    <option key={type} value={type}>
                                        {type}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="mb-1 block text-xs font-medium text-muted">From Date</label>
                            <input
                                type="date"
                                value={fromDateFilter}
                                onChange={(e) => setFromDateFilter(e.target.value)}
                                className="w-full rounded-xl border border-(--line) bg-white px-3 py-2 text-sm text-ink"
                            />
                        </div>
                        <div>
                            <label className="mb-1 block text-xs font-medium text-muted">To Date</label>
                            <input
                                type="date"
                                value={toDateFilter}
                                onChange={(e) => setToDateFilter(e.target.value)}
                                className="w-full rounded-xl border border-(--line) bg-white px-3 py-2 text-sm text-ink"
                            />
                        </div>
                    </div>

                    {ingLogsError && <Alert>{ingLogsError}</Alert>}

                    {ingLogsLoading ? (
                        <div className="flex items-center gap-2 py-6 text-sm text-muted">
                            <Spinner />
                            <span>Loading ingredient stock updates…</span>
                        </div>
                    ) : visibleIngredientLogs.length === 0 ? (
                        <EmptyState title="No ingredient stock updates found">
                            No audit log records match the selected filters.
                        </EmptyState>
                    ) : (
                        <div className="overflow-x-auto rounded-xl border border-(--line)">
                            <table className="w-full border-collapse text-left text-sm">
                                <thead>
                                <tr className="border-b border-(--line) bg-field text-xs font-semibold tracking-wider text-muted uppercase">
                                    <th className="px-4 py-3">Time</th>
                                    <th className="px-4 py-3">Ingredient</th>
                                    <th className="px-4 py-3">Cafeteria</th>
                                    <th className="px-4 py-3">Action</th>
                                    <th className="px-4 py-3">Before</th>
                                    <th className="px-4 py-3">After</th>
                                    <th className="px-4 py-3">Unit</th>
                                    {hasDiscarded && <th className="px-4 py-3">Discarded</th>}
                                </tr>
                                </thead>
                                <tbody className="divide-y divide-(--line)">
                                {visibleIngredientLogs.map((log) => (
                                    <tr key={log.movementId} className="hover:bg-field/50">
                                        <td className="px-4 py-3 text-muted">{formatDateTime(log.updatedAt)}</td>
                                        <td className="px-4 py-3 font-medium text-ink">
                                            {log.ingredientName} (#{log.ingredientId})
                                        </td>
                                        <td className="px-4 py-3 text-ink">
                                            {log.cafeteriaId != null ? `${log.cafeteriaName} (#${log.cafeteriaId})` : "Central stock"}
                                        </td>
                                        <td className="px-4 py-3">
                                                <span
                                                    className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${actionButtonStyle(log.movementType)}`}
                                                >
                                                    {log.movementType}
                                                </span>
                                        </td>
                                        <td className="px-4 py-3 text-ink tabular-nums">{log.previousQuantity}</td>
                                        <td className="px-4 py-3 font-semibold text-ink tabular-nums">
                                            {log.newQuantity}
                                        </td>
                                        <td className="px-4 py-3 text-muted">{log.unit}</td>
                                        {hasDiscarded && (
                                            <td className="px-4 py-3 font-semibold text-rose-700 tabular-nums">
                                                {(log.discardedQuantity ?? 0) > 0 ? log.discardedQuantity : "—"}
                                            </td>
                                        )}
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            ) : isAdmin && activeTab === "admin" ? (
                adminEntries.length === 0 ? (
                    <EmptyState title="No admin actions recorded yet">
                        Actions like creating cafeterias, assigning employees, updating info, or deleting records appear here.
                    </EmptyState>
                ) : (
                    <div className="overflow-hidden rounded-2xl border border-(--line) bg-white shadow-xs">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead>
                            <tr className="border-b border-(--line) bg-field text-xs font-semibold tracking-wider text-muted uppercase">
                                <th className="px-4 py-3">#ID</th>
                                <th className="px-4 py-3">ACTION</th>
                                <th className="px-4 py-3">ENTITY</th>
                                <th className="px-4 py-3">TARGET</th>
                                <th className="px-4 py-3">STATUS</th>
                                <th className="px-4 py-3">DETAILS</th>
                                <th className="px-4 py-3">BY</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-(--line)">
                            {adminEntries.map((entry, idx) => {
                                const isAvailable = entry.status === "AVAILABLE" && entry.action !== "DELETE";
                                return (
                                    <tr key={entry.id} className="hover:bg-field/50">
                                        <td className="px-4 py-3 text-muted tabular-nums">{idx + 1}</td>
                                        <td className="px-4 py-3">
                                                <span
                                                    className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${actionButtonStyle(entry.action)}`}
                                                >
                                                    {entry.action}
                                                </span>
                                        </td>
                                        <td className="px-4 py-3 font-medium text-ink">{entry.entity}</td>
                                        <td className="px-4 py-3 text-ink">{entry.targetLabel}</td>
                                        <td className="px-4 py-3">
                                                <span
                                                    className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                                                        isAvailable
                                                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                                            : "border-rose-200 bg-rose-50 text-rose-700"
                                                    }`}
                                                >
                                                    {isAvailable ? "Available" : "Not available"}
                                                </span>
                                        </td>
                                        <td className="px-4 py-3 text-muted">{entry.details}</td>
                                        <td className="px-4 py-3 text-muted">{entry.actorName}</td>
                                    </tr>
                                );
                            })}
                            </tbody>
                        </table>
                    </div>
                )
            ) : visibleEmployeeEntries.length === 0 ? (
                <EmptyState
                    title={isAdmin ? "No staff or cafeteria history recorded yet" : "No history recorded for your account yet"}
                >
                    {isAdmin
                        ? "Stock additions, replenishments, cafeteria assignments, and staff updates appear here."
                        : "Your menu updates, stock adjustments, and profile actions appear here."}
                </EmptyState>
            ) : (
                <div className="overflow-hidden rounded-2xl border border-(--line) bg-white shadow-xs">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                        <tr className="border-b border-(--line) bg-field text-xs font-semibold tracking-wider text-muted uppercase">
                            <th className="px-4 py-3">#ID</th>
                            <th className="px-4 py-3">EMPLOYEE</th>
                            <th className="px-4 py-3">CAFETERIA</th>
                            <th className="px-4 py-3">ACTION</th>
                            <th className="px-4 py-3">DETAILS</th>
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-(--line)">
                        {visibleEmployeeEntries.map((entry, idx) => (
                            <tr key={entry.id} className="hover:bg-field/50">
                                <td className="px-4 py-3 text-muted tabular-nums">{idx + 1}</td>
                                <td className="px-4 py-3 font-medium text-ink">
                                    <span>{entry.employeeName}</span>
                                    {entry.employeeOutOfWork && (
                                        <span className="ml-2 inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                                                Out of work
                                            </span>
                                    )}
                                </td>
                                <td className="px-4 py-3 text-ink">{entry.cafeteriaName}</td>
                                <td className="px-4 py-3">
                                        <span
                                            className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${actionButtonStyle(entry.action)}`}
                                        >
                                            {entry.action}
                                        </span>
                                </td>
                                <td className="px-4 py-3 text-muted">{entry.details}</td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
}