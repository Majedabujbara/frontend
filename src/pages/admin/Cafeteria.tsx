import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { historyStore, type EmployeeCafeteriaHistoryEntry } from "@/app/history";
import { paths } from "@/app/paths";
import { cafeteriasApi, type Cafeteria, type CafeteriaDetail } from "@/api/cafeterias";
import { useCurrentUser } from "@/auth/AuthContext";
import { AsyncView } from "@/components/ui/AsyncView";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable, getCrudActionButtonClass } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { ResourceFormDialog } from "@/components/layout/ResourceFormDialog";
import { ResourcePage } from "@/components/layout/ResourcePage";
import type { Column, FormField, RowAction } from "@/components/layout/resource";
import { formatDate } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

type CafeteriaOpenStatus = "OPEN" | "CLOSED";

interface CafeteriaFormValues {
    name: string;
    phone: string;
    openStatus: string;
}

interface DeletedCafeteriaSnapshot {
    cafeteriaId: number;
    name: string;
    phone: string;
    createdAt: string;
    deletedAt: string;
    employees: Array<{
        id: number;
        fullName: string;
        email: string;
        phone: string;
    }>;
}

type DialogState =
    | { kind: "create" }
    | { kind: "edit"; cafeteria: Cafeteria }
    | { kind: "delete"; cafeteria: Cafeteria }
    | { kind: "deletedView"; snapshot: DeletedCafeteriaSnapshot }
    | { kind: "deletedHistory"; snapshot: DeletedCafeteriaSnapshot };

const DELETED_CAFETERIAS_KEY = "luqmatna.admin.deletedCafeterias.v1";
const CAFETERIA_STATUS_KEY = "luqmatna.admin.cafeteriaOpenStatus.v1";

function normalizeOpenStatus(value: string): CafeteriaOpenStatus {
    return value.toUpperCase() === "CLOSED" ? "CLOSED" : "OPEN";
}

function readStatusMap(): Record<number, CafeteriaOpenStatus> {
    try {
        const raw = localStorage.getItem(CAFETERIA_STATUS_KEY);
        if (!raw) return {};
        const parsed: unknown = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return {};
        const result: Record<number, CafeteriaOpenStatus> = {};
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
            const id = Number(k);
            if (!Number.isNaN(id) && (v === "OPEN" || v === "CLOSED")) {
                result[id] = v;
            }
        }
        return result;
    } catch {
        return {};
    }
}

function writeStatusMap(map: Record<number, CafeteriaOpenStatus>): void {
    try {
        localStorage.setItem(CAFETERIA_STATUS_KEY, JSON.stringify(map));
    } catch {
        // Ignore storage quota issues
    }
}

function getCafeteriaOpenStatus(
    cafeteria: Cafeteria | CafeteriaDetail,
    statusMap: Record<number, CafeteriaOpenStatus>,
): CafeteriaOpenStatus {
    const saved = statusMap[cafeteria.cafeteriaId];
    if (saved) return saved;
    const rawObj = cafeteria as unknown as Record<string, unknown>;
    if (typeof rawObj.isOpen === "boolean") {
        return rawObj.isOpen ? "OPEN" : "CLOSED";
    }
    if (typeof rawObj.status === "string") {
        return normalizeOpenStatus(rawObj.status);
    }
    return "OPEN";
}

function readDeletedCafeterias(): DeletedCafeteriaSnapshot[] {
    try {
        const raw = localStorage.getItem(DELETED_CAFETERIAS_KEY);
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as DeletedCafeteriaSnapshot[]) : [];
    } catch {
        return [];
    }
}

function writeDeletedCafeterias(list: DeletedCafeteriaSnapshot[]): void {
    try {
        localStorage.setItem(DELETED_CAFETERIAS_KEY, JSON.stringify(list));
    } catch {
        // Ignore storage quota issues
    }
}

function getCustomerMenuPath(cafeteriaId: number): string {
    const candidate = paths as Record<string, unknown>;
    if (typeof candidate.cafeteriaMenu === "function") {
        return (candidate.cafeteriaMenu as (id: number) => string)(cafeteriaId);
    }
    if (typeof candidate.menu === "string") {
        return `${candidate.menu}?cafeteria=${cafeteriaId}`;
    }
    return `/cafeterias/${cafeteriaId}/menu`;
}

const fields: FormField<CafeteriaFormValues>[] = [
    { name: "name", label: "Name", required: true, minLength: 2, maxLength: 75 },
    { name: "phone", label: "Phone", type: "tel", required: true, placeholder: "07XXXXXXXX" },
    {
        name: "openStatus",
        label: "Status",
        type: "select",
        required: true,
        options: [
            { value: "OPEN", label: "Open" },
            { value: "CLOSED", label: "Closed" },
        ],
    },
];

export function CafeteriaPage() {
    const user = useCurrentUser();
    const isAdmin = user.role === "ADMIN";
    const isCustomer = user.role === "CUSTOMER";
    const navigate = useNavigate();
    const toast = useToast();
    const [dialog, setDialog] = useState<DialogState | null>(null);
    const [deletedList, setDeletedList] = useState<DeletedCafeteriaSnapshot[]>(readDeletedCafeterias);
    const [statusMap, setStatusMap] = useState<Record<number, CafeteriaOpenStatus>>(readStatusMap);
    const [customerSearch, setCustomerSearch] = useState("");

    const list = useAsync(
        (signal) =>
            isCustomer
                ? cafeteriasApi.customerList(signal)
                : isAdmin
                    ? cafeteriasApi.list(signal)
                    : cafeteriasApi.myCafeteria(signal).then((detail) => [detail as unknown as Cafeteria]),
        [isCustomer, isAdmin],
    );

    function setCafeteriaStatus(cafeteriaId: number, nextStatus: CafeteriaOpenStatus, cafeteriaName?: string) {
        const nextMap: Record<number, CafeteriaOpenStatus> = {
            ...statusMap,
            [cafeteriaId]: nextStatus,
        };
        setStatusMap(nextMap);
        writeStatusMap(nextMap);

        if (isAdmin && cafeteriaName) {
            historyStore.recordAdminAction({
                actorName: user.fullName,
                actorEmail: user.email,
                action: "UPDATE",
                entity: "CAFETERIA",
                targetLabel: cafeteriaName,
                status: nextStatus === "OPEN" ? "AVAILABLE" : "NOT_AVAILABLE",
                details: `Set cafeteria "${cafeteriaName}" status to ${nextStatus === "OPEN" ? "Open" : "Closed"}.`,
            });
        }
    }

    function done(message: string) {
        toast.success(message);
        setDialog(null);
        setDeletedList(readDeletedCafeterias());
        list.reload();
    }

    if (isCustomer) {
        const trimmedQuery = customerSearch.trim().toLowerCase();

        return (
            <>
                <PageHeader title="Cafeterias" description="Choose an open campus cafeteria to browse its menu." />

                <div className="mb-5">
                    <input
                        type="search"
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        placeholder="Search cafeteria by name or phone"
                        className="w-full max-w-sm rounded-xl border border-(--line) bg-white px-3.5 py-2 text-sm text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-sky-500"
                    />
                </div>

                <AsyncView state={list} onRetry={list.reload}>
                    {(cafeterias) => {
                        const filteredCafeterias = trimmedQuery
                            ? cafeterias.filter(
                                (c) =>
                                    c.name.toLowerCase().includes(trimmedQuery) ||
                                    c.phone.toLowerCase().includes(trimmedQuery),
                            )
                            : cafeterias;

                        if (filteredCafeterias.length === 0) {
                            return (
                                <EmptyState title="No cafeterias available">
                                    No cafeterias match your search right now.
                                </EmptyState>
                            );
                        }

                        return (
                            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {filteredCafeterias.map((caf) => {
                                    const openStatus = getCafeteriaOpenStatus(caf, statusMap);
                                    const isOpen = openStatus === "OPEN";
                                    const menuUrl = getCustomerMenuPath(caf.cafeteriaId);

                                    return (
                                        <div
                                            key={caf.cafeteriaId}
                                            onClick={() => {
                                                if (isOpen) {
                                                    navigate(menuUrl);
                                                }
                                            }}
                                            role="button"
                                            tabIndex={isOpen ? 0 : -1}
                                            aria-disabled={!isOpen}
                                            onKeyDown={(e) => {
                                                if (isOpen && (e.key === "Enter" || e.key === " ")) {
                                                    e.preventDefault();
                                                    navigate(menuUrl);
                                                }
                                            }}
                                            className={`flex flex-col justify-between rounded-2xl border border-(--line) bg-white p-5 shadow-xs transition-all ${
                                                isOpen
                                                    ? "cursor-pointer hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md"
                                                    : "cursor-not-allowed"
                                            }`}
                                        >
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <h2 className="text-base font-semibold text-ink">{caf.name}</h2>
                                                    <span
                                                        className={`rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${
                                                            isOpen
                                                                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                                                : "border-rose-300 bg-rose-100 text-rose-800"
                                                        }`}
                                                    >
                            {isOpen ? "Open" : "Closed"}
                          </span>
                                                </div>
                                                <p className="mt-2 text-sm text-muted">Phone: {caf.phone}</p>
                                                <p className="mt-1 text-xs text-muted">Since {formatDate(caf.createdAt)}</p>
                                            </div>

                                            <div className="mt-5 flex items-center justify-end border-t border-(--line) pt-3.5">
                                                {isOpen ? (
                                                    <Link
                                                        to={menuUrl}
                                                        onClick={(e) => e.stopPropagation()}
                                                        className="inline-flex items-center justify-center rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-1.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-100"
                                                    >
                                                        View Menu →
                                                    </Link>
                                                ) : (
                                                    <span
                                                        aria-disabled="true"
                                                        onClick={(e) => {
                                                            e.preventDefault();
                                                            e.stopPropagation();
                                                        }}
                                                        className="inline-flex cursor-not-allowed items-center justify-center rounded-xl border border-slate-300 bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-700"
                                                    >
                            View Menu →
                          </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        );
                    }}
                </AsyncView>
            </>
        );
    }

    const columns: Column<Cafeteria>[] = [
        { header: "Name", cell: (c: Cafeteria) => c.name, className: "font-medium" },
        { header: "Phone", cell: (c: Cafeteria) => c.phone },
        ...(isAdmin
            ? [
                {
                    header: "Status",
                    cell: (c: Cafeteria) => {
                        const current = getCafeteriaOpenStatus(c, statusMap);
                        const isOpen = current === "OPEN";
                        return (
                            <button
                                type="button"
                                onClick={() => {
                                    const next: CafeteriaOpenStatus = isOpen ? "CLOSED" : "OPEN";
                                    setCafeteriaStatus(c.cafeteriaId, next, c.name);
                                    toast.success(`${c.name} is now ${next === "OPEN" ? "Open" : "Closed"}.`);
                                }}
                                className={`inline-flex cursor-pointer items-center rounded-lg border px-2.5 py-0.5 text-xs font-semibold transition-colors ${
                                    isOpen
                                        ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                        : "border-rose-300 bg-rose-100 text-rose-800 hover:bg-rose-200"
                                }`}
                            >
                                {isOpen ? "Open" : "Closed"}
                            </button>
                        );
                    },
                },
            ]
            : []),
        { header: "Created", cell: (c: Cafeteria) => formatDate(c.createdAt), className: "text-muted" },
    ];

    const rowActions: RowAction<Cafeteria>[] | undefined = isAdmin
        ? [
            { label: "View", onClick: (c: Cafeteria) => setDialog({ kind: "edit", cafeteria: c }) },
            { label: "Edit", onClick: (c: Cafeteria) => setDialog({ kind: "edit", cafeteria: c }) },
            { label: "Delete", tone: "danger", onClick: (c: Cafeteria) => setDialog({ kind: "delete", cafeteria: c }) },
        ]
        : undefined;

    const deletedColumns: Column<DeletedCafeteriaSnapshot>[] = [
        { header: "Name", cell: (d: DeletedCafeteriaSnapshot) => d.name, className: "font-medium" },
        { header: "Phone", cell: (d: DeletedCafeteriaSnapshot) => d.phone },
        {
            header: "Status",
            cell: () => (
                <span className="inline-flex items-center rounded-lg border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
          Not available
        </span>
            ),
        },
        { header: "Deleted", cell: (d: DeletedCafeteriaSnapshot) => formatDate(d.deletedAt), className: "text-muted" },
    ];

    return (
        <>
            <ResourcePage
                title={isAdmin ? "Cafeterias" : "My cafeteria"}
                description={
                    isAdmin
                        ? "Create, manage, and set open or closed status for campus cafeterias."
                        : "Assigned cafeteria overview."
                }
                primaryAction={isAdmin ? { label: "New cafeteria", onClick: () => setDialog({ kind: "create" }) } : undefined}
                list={list}
                onRetry={list.reload}
                table={{
                    columns,
                    rowId: (c: Cafeteria) => c.cafeteriaId,
                    rowActions,
                    searchFields: (c: Cafeteria) => [c.name, c.phone],
                    searchPlaceholder: "Search by name or phone",
                    empty: { title: "No cafeterias yet", hint: "Create the first cafeteria to start assigning staff." },
                }}
            >
                {isAdmin && dialog?.kind === "create" && (
                    <ResourceFormDialog
                        title="New cafeteria"
                        submitLabel="Create cafeteria"
                        fields={fields}
                        initialValues={{ name: "", phone: "", openStatus: "OPEN" }}
                        onSubmit={async (values: CafeteriaFormValues) => {
                            const nextStatus = normalizeOpenStatus(values.openStatus);
                            const created = await cafeteriasApi.create({ name: values.name, phone: values.phone });
                            setCafeteriaStatus(created.cafeteriaId, nextStatus);
                            historyStore.recordAdminAction({
                                actorName: user.fullName,
                                actorEmail: user.email,
                                action: "CREATE",
                                entity: "CAFETERIA",
                                targetLabel: created.name,
                                status: nextStatus === "OPEN" ? "AVAILABLE" : "NOT_AVAILABLE",
                                details: `Created cafeteria "${created.name}" (${created.phone}) [${
                                    nextStatus === "OPEN" ? "Open" : "Closed"
                                }].`,
                            });
                            return created;
                        }}
                        onSaved={(c: Cafeteria) => done(`Created ${c.name}.`)}
                        onClose={() => setDialog(null)}
                    />
                )}

                {isAdmin && dialog?.kind === "edit" && (
                    <ResourceFormDialog
                        title="Edit cafeteria"
                        submitLabel="Save changes"
                        fields={fields}
                        initialValues={{
                            name: dialog.cafeteria.name,
                            phone: dialog.cafeteria.phone,
                            openStatus: getCafeteriaOpenStatus(dialog.cafeteria, statusMap),
                        }}
                        onSubmit={async (values: CafeteriaFormValues) => {
                            const nextStatus = normalizeOpenStatus(values.openStatus);
                            const updated = await cafeteriasApi.update(dialog.cafeteria.cafeteriaId, {
                                name: values.name,
                                phone: values.phone,
                            });
                            setCafeteriaStatus(updated.cafeteriaId, nextStatus);
                            historyStore.recordAdminAction({
                                actorName: user.fullName,
                                actorEmail: user.email,
                                action: "UPDATE",
                                entity: "CAFETERIA",
                                targetLabel: updated.name,
                                status: nextStatus === "OPEN" ? "AVAILABLE" : "NOT_AVAILABLE",
                                details: `Updated cafeteria "${updated.name}" (${updated.phone}) [${
                                    nextStatus === "OPEN" ? "Open" : "Closed"
                                }].`,
                            });
                            return updated;
                        }}
                        onSaved={(c: Cafeteria) => done(`Saved ${c.name}.`)}
                        onClose={() => setDialog(null)}
                    />
                )}

                {isAdmin && dialog?.kind === "delete" && (
                    <ConfirmDialog
                        title="Delete cafeteria"
                        confirmLabel="Delete cafeteria"
                        onClose={() => setDialog(null)}
                        onConfirm={async () => {
                            let snapshotEmployees: DeletedCafeteriaSnapshot["employees"];
                            try {
                                const detail = await cafeteriasApi.get(dialog.cafeteria.cafeteriaId);
                                snapshotEmployees = detail.employees.map((e) => ({
                                    id: e.id,
                                    fullName: e.fullName,
                                    email: e.email,
                                    phone: e.phone,
                                }));
                            } catch {
                                snapshotEmployees = historyStore
                                    .getEmployeeEntries()
                                    .filter((h) => h.cafeteriaId === dialog.cafeteria.cafeteriaId)
                                    .map((h) => ({
                                        id: h.employeeId,
                                        fullName: h.employeeName,
                                        email: h.employeeEmail,
                                        phone: "",
                                    }));
                            }

                            await cafeteriasApi.remove(dialog.cafeteria.cafeteriaId);

                            const snapshot: DeletedCafeteriaSnapshot = {
                                cafeteriaId: dialog.cafeteria.cafeteriaId,
                                name: dialog.cafeteria.name,
                                phone: dialog.cafeteria.phone,
                                createdAt: dialog.cafeteria.createdAt,
                                deletedAt: new Date().toISOString(),
                                employees: snapshotEmployees,
                            };

                            writeDeletedCafeterias([
                                snapshot,
                                ...readDeletedCafeterias().filter((d) => d.cafeteriaId !== snapshot.cafeteriaId),
                            ]);

                            historyStore.markCafeteriaEmployeesOutOfWork(dialog.cafeteria.cafeteriaId);
                            historyStore.markAdminTargetUnavailable(dialog.cafeteria.name, "CAFETERIA");
                            historyStore.recordAdminAction({
                                actorName: user.fullName,
                                actorEmail: user.email,
                                action: "DELETE",
                                entity: "CAFETERIA",
                                targetLabel: dialog.cafeteria.name,
                                status: "NOT_AVAILABLE",
                                details: `Deleted cafeteria "${dialog.cafeteria.name}" (#${dialog.cafeteria.cafeteriaId}).`,
                            });

                            done(`Deleted ${dialog.cafeteria.name}.`);
                        }}
                    >
                        <p>
                            Delete <strong>{dialog.cafeteria.name}</strong>? It will stay under deleted cafeterias with its
                            history and employees marked out of work.
                        </p>
                    </ConfirmDialog>
                )}
            </ResourcePage>

            {isAdmin && deletedList.length > 0 && (
                <section className="mt-8">
                    <h2 className="text-base font-semibold text-ink">Deleted cafeterias</h2>
                    <p className="mt-1 mb-4 text-sm text-muted">
                        Removed cafeterias with their full history and employees marked out of work.
                    </p>

                    <DataTable
                        rows={deletedList}
                        columns={deletedColumns}
                        rowId={(d: DeletedCafeteriaSnapshot) => `deleted-${d.cafeteriaId}`}
                        rowActions={[
                            {
                                label: "History",
                                onClick: (d: DeletedCafeteriaSnapshot) => setDialog({ kind: "deletedHistory", snapshot: d }),
                            },
                            {
                                label: "View",
                                onClick: (d: DeletedCafeteriaSnapshot) => setDialog({ kind: "deletedView", snapshot: d }),
                            },
                        ]}
                    />
                </section>
            )}

            {dialog?.kind === "deletedView" && (
                <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-200"
                >
                    <div className="w-full max-w-lg rounded-2xl border border-(--line) bg-white p-6 shadow-xl transition-all duration-200">
                        <h3 className="text-base font-semibold text-ink">{dialog.snapshot.name} — Details</h3>
                        <div className="mt-4 space-y-2 text-sm">
                            <p>
                                <strong className="text-muted">Phone:</strong> {dialog.snapshot.phone}
                            </p>
                            <p>
                                <strong className="text-muted">Status:</strong>{" "}
                                <span className="inline-flex items-center rounded-lg border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                  Not available (Deleted)
                </span>
                            </p>
                            <p>
                                <strong className="text-muted">Deleted at:</strong> {formatDate(dialog.snapshot.deletedAt)}
                            </p>
                        </div>

                        <div className="mt-5">
                            <h4 className="text-xs font-semibold tracking-wider text-muted uppercase">
                                Employees in this cafeteria (Now deleted / Out of work)
                            </h4>
                            {dialog.snapshot.employees.length === 0 ? (
                                <p className="mt-2 text-sm text-muted">No employees recorded for this cafeteria.</p>
                            ) : (
                                <ul className="mt-2 rounded-xl border border-(--line) bg-white">
                                    {dialog.snapshot.employees.map((emp, idx) => (
                                        <li
                                            key={emp.id}
                                            className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm ${
                                                idx > 0 ? "border-t border-(--line)" : ""
                                            }`}
                                        >
                                            <div>
                                                <p className="font-medium text-ink">{emp.fullName}</p>
                                                <p className="text-xs text-muted">{emp.email}</p>
                                            </div>
                                            <span className="inline-flex items-center rounded-lg border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                        Out of work
                      </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>

                        <div className="mt-6 flex justify-end">
                            <Button variant="secondary" onClick={() => setDialog(null)}>
                                Rollback
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {dialog?.kind === "deletedHistory" && (
                <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-200"
                >
                    <div className="w-full max-w-2xl rounded-2xl border border-(--line) bg-white p-6 shadow-xl transition-all duration-200">
                        <h3 className="text-base font-semibold text-ink">{dialog.snapshot.name} — History</h3>
                        <p className="mt-1 text-xs text-muted">All activity recorded for this cafeteria.</p>

                        <div className="mt-4 max-h-80 overflow-y-auto rounded-xl border border-(--line) bg-white">
                            {(() => {
                                const empLogs: EmployeeCafeteriaHistoryEntry[] = historyStore
                                    .getEmployeeEntries()
                                    .filter(
                                        (h) =>
                                            h.cafeteriaId === dialog.snapshot.cafeteriaId ||
                                            h.cafeteriaName.toLowerCase() === dialog.snapshot.name.toLowerCase(),
                                    );
                                const adminLogs = historyStore
                                    .getAdminEntries()
                                    .filter(
                                        (a) =>
                                            a.entity === "CAFETERIA" &&
                                            a.targetLabel.toLowerCase() === dialog.snapshot.name.toLowerCase(),
                                    );

                                if (empLogs.length === 0 && adminLogs.length === 0) {
                                    return <p className="p-4 text-sm text-muted">No history entries found for this cafeteria.</p>;
                                }

                                return (
                                    <div className="text-sm">
                                        {adminLogs.map((a, idx) => (
                                            <div
                                                key={a.id}
                                                className={`flex items-center justify-between gap-3 px-4 py-2.5 ${
                                                    idx > 0 ? "border-t border-(--line)" : ""
                                                }`}
                                            >
                                                <div>
                                                    <span className="font-semibold text-ink">{a.action}</span> ·{" "}
                                                    <span className="text-muted">{a.details}</span>
                                                </div>
                                                <span className={getCrudActionButtonClass("history")}>{formatDate(a.timestamp)}</span>
                                            </div>
                                        ))}
                                        {empLogs.map((e, idx) => (
                                            <div
                                                key={e.id}
                                                className={`flex items-center justify-between gap-3 px-4 py-2.5 ${
                                                    idx > 0 || adminLogs.length > 0 ? "border-t border-(--line)" : ""
                                                }`}
                                            >
                                                <div>
                                                    <span className="font-semibold text-ink">{e.employeeName}</span> ({e.action}) ·{" "}
                                                    <span className="text-muted">{e.details}</span>
                                                </div>
                                                <span className="text-xs text-muted">{formatDate(e.timestamp)}</span>
                                            </div>
                                        ))}
                                    </div>
                                );
                            })()}
                        </div>

                        <div className="mt-6 flex justify-end">
                            <Button variant="secondary" onClick={() => setDialog(null)}>
                                Rollback
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}