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
    const [activeTab, setActiveTab] = useState<"admin" | "employee">(isAdmin ? "admin" : "employee");

    const adminEntries = historyStore.getAdminEntries();
    const employeeEntries = historyStore.getEmployeeEntries().filter((entry) => {
        if (!isEmployee) return true;
        const matchById = entry.employeeId === user.id;
        const matchByEmail = entry.employeeEmail.toLowerCase() === user.email.toLowerCase();
        const matchByCafeteria = user.cafeteriaId != null && entry.cafeteriaId === user.cafeteriaId;
        return matchById || matchByEmail || matchByCafeteria;
    });

    return (
        <>
            <PageHeader
                title="History"
                description={
                    isAdmin
                        ? "Administrative operations, availability status, and per-cafeteria staff history."
                        : "Cafeteria activity log preserved across transfers and removals."
                }
            />

            {isAdmin && (
                <div className="mb-5 flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        variant={activeTab === "admin" ? "primary" : "secondary"}
                        onClick={() => setActiveTab("admin")}
                    >
                        Admin actions
                    </Button>
                    <Button
                        type="button"
                        variant={activeTab === "employee" ? "primary" : "secondary"}
                        onClick={() => setActiveTab("employee")}
                    >
                        Cafeteria &amp; staff history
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
            ) : employeeEntries.length === 0 ? (
                <EmptyState title="No cafeteria history recorded yet">
                    Cafeteria menu updates, stock adjustments, and staff assignments are logged here.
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
                        {employeeEntries.map((entry, idx) => (
                            <tr key={entry.id} className="hover:bg-field/50">
                                <td className="px-4 py-3 text-muted tabular-nums">{idx + 1}</td>
                                <td className="px-4 py-3 font-medium text-ink">{entry.employeeName}</td>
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