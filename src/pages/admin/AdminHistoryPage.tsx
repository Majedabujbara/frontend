import { useState } from "react";
import { historyStore } from "@/app/history";
import { useCurrentUser } from "@/auth/AuthContext";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

function actionButtonStyle(action: string): string {
    switch (action) {
        case "CREATE":
        case "MENU_ITEM_ADDED":
        case "STOCK_UPDATED":
            return "border-emerald-200 bg-emerald-50 text-emerald-700";
        case "ASSIGN":
        case "CAFETERIA_REASSIGNED":
        case "VIEW_PROFILE":
            return "border-sky-200 bg-sky-50 text-sky-700";
        case "UPDATE":
        case "PASSWORD":
            return "border-amber-200 bg-amber-50 text-amber-800";
        case "LOGIN":
            return "border-indigo-200 bg-indigo-50 text-indigo-700";
        case "DELETE":
        case "MENU_ITEM_REMOVED":
            return "border-rose-200 bg-rose-50 text-rose-700";
        default:
            return "border-sky-200 bg-sky-50 text-sky-700";
    }
}

export function AdminHistoryPage() {
    const user = useCurrentUser();
    const isAdmin = user.role === "ADMIN";
    const isEmployee = user.role === "EMPLOYEE";
    const [activeTab, setActiveTab] = useState<"admin" | "employee">(isAdmin ? "employee" : "employee");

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
                        ? "All staff & cafeteria history and administrative operations, preserved after soft deletion."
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
                        Staff &amp; cafeteria history ({allEmployeeAndCafeteriaEntries.length})
                    </Button>
                    <Button
                        type="button"
                        variant={activeTab === "admin" ? "primary" : "secondary"}
                        onClick={() => setActiveTab("admin")}
                    >
                        Admin actions ({adminEntries.length})
                    </Button>
                </div>
            )}

            {isAdmin && activeTab === "admin" ? (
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