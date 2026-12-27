import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { historyStore } from "@/app/history";
import { paths } from "@/app/paths";
import { cafeteriasApi, type Cafeteria, type CafeteriaDetail } from "@/api/cafeterias";
import { ApiError } from "@/api/http";
import { useCurrentUser } from "@/auth/AuthContext";
import { AsyncView } from "@/components/ui/AsyncView";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { ResourceFormDialog } from "@/components/layout/ResourceFormDialog";
import { ResourcePage } from "@/components/layout/ResourcePage";
import type { Column, FormField, RowAction } from "@/components/layout/resource";
import { formatDate } from "@/lib/format";
import { errorMessage } from "@/lib/errors";
import { useAsync } from "@/lib/useAsync";

type CafeteriaOpenStatus = "OPEN" | "CLOSED";

interface CafeteriaFormValues {
    name: string;
    phone: string;
}

type DialogState =
    | { kind: "create" }
    | { kind: "view"; cafeteria: Cafeteria }
    | { kind: "edit"; cafeteria: Cafeteria }
    | { kind: "delete"; cafeteria: Cafeteria };

const LEGACY_STORAGE_KEYS = [
    "luqmatna.admin.cafeteriaOpenStatus.v1",
    "luqmatna.admin.deletedCafeterias.v1",
];

function getCafeteriaOpenStatus(cafeteria: { deletedAt?: string | null }): CafeteriaOpenStatus {
    return cafeteria.deletedAt ? "CLOSED" : "OPEN";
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
    {
        name: "name",
        label: "Name",
        required: true,
        minLength: 2,
        maxLength: 40,
        pattern: "[A-Za-z\\u0600-\\u06FF]{2,}(?: [A-Za-z\\u0600-\\u06FF]+)*",
        title: "Letters only (at least 2), with a single space between words.",
        hint: "2–40 letters, single spaces between words.",
    },
    {
        name: "phone",
        label: "Phone",
        type: "tel",
        required: true,
        minLength: 10,
        maxLength: 10,
        pattern: "07[789][0-9]{7}",
        title: "10 digits starting with 077, 078 or 079.",
        placeholder: "07XXXXXXXX",
        hint: "Starts with 077, 078 or 079.",
    },
];

function asFieldConflict(error: unknown): unknown {
    if (error instanceof ApiError && error.status === 409) {
        const lower = error.message.toLowerCase();
        const field = lower.includes("phone") ? "phone" : lower.includes("name") ? "name" : null;
        if (field) return new ApiError(409, error.message, { [field]: error.message });
    }
    return error;
}

export function CafeteriaPage() {
    const user = useCurrentUser();
    const isAdmin = user.role === "ADMIN";
    const isCustomer = user.role === "CUSTOMER";
    const navigate = useNavigate();
    const toast = useToast();
    const [dialog, setDialog] = useState<DialogState | null>(null);
    const [customerSearch, setCustomerSearch] = useState("");
    const [pauseBusy, setPauseBusy] = useState(false);
    const [pauseConfirmOpen, setPauseConfirmOpen] = useState(false);

    useEffect(() => {
        try {
            LEGACY_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
        } catch {
            // Storage unavailable: nothing to clean.
        }
    }, []);

    const list = useAsync(
        (signal) =>
            isCustomer
                ? cafeteriasApi.customerList(signal)
                : isAdmin
                    ? cafeteriasApi.list(signal)
                    : cafeteriasApi.myCafeteria(signal).then((detail) => [detail as unknown as Cafeteria]),
        [isCustomer, isAdmin],
    );

    function duplicateFieldError(values: CafeteriaFormValues, exceptId?: number): ApiError | null {
        const rows = list.status === "success" ? list.data.filter((c) => c.cafeteriaId !== exceptId) : [];
        if (rows.some((c) => c.name.trim().toLowerCase() === values.name.trim().toLowerCase())) {
            return new ApiError(409, "Cafeteria name already exists", { name: "Cafeteria name already exists" });
        }
        if (rows.some((c) => c.phone === values.phone.trim())) {
            return new ApiError(409, "Cafeteria phone already exists", { phone: "Cafeteria phone already exists" });
        }
        return null;
    }

    function done(message: string) {
        toast.success(message);
        setDialog(null);
        list.reload();
    }

    async function togglePause() {
        if (dialog?.kind !== "edit") return;
        const target = dialog.cafeteria;
        const resume = target.pausedAt != null;
        setPauseBusy(true);
        try {
            const updated = resume
                ? await cafeteriasApi.resume(target.cafeteriaId)
                : await cafeteriasApi.pause(target.cafeteriaId);
            historyStore.recordAdminAction({
                actorName: user.fullName,
                actorEmail: user.email,
                action: "UPDATE",
                entity: "CAFETERIA",
                targetLabel: updated.name,
                status: "AVAILABLE",
                details: `${resume ? "Resumed" : "Paused"} cafeteria "${updated.name}".`,
            });
            setPauseConfirmOpen(false);
            done(`${resume ? "Resumed" : "Paused"} ${updated.name}.`);
        } catch (err) {
            setPauseConfirmOpen(false);
            toast.error(errorMessage(err));
        } finally {
            setPauseBusy(false);
        }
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
                                    const openStatus = getCafeteriaOpenStatus(caf);
                                    const isPaused = caf.pausedAt != null;
                                    const isOpen = openStatus === "OPEN" && !isPaused;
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
                                                        {isPaused ? "Paused" : isOpen ? "Open" : "Closed"}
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
        { header: "Created", cell: (c: Cafeteria) => formatDate(c.createdAt), className: "text-muted" },
        {
            header: "Status",
            cell: (c: Cafeteria) =>
                c.pausedAt != null ? (
                    <span className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        Paused
                    </span>
                ) : getCafeteriaOpenStatus(c) === "OPEN" ? (
                    "Open"
                ) : (
                    "Closed"
                ),
        },
    ];

    const rowActions: RowAction<Cafeteria>[] | undefined = isAdmin
        ? [
            { label: "View", onClick: (c: Cafeteria) => setDialog({ kind: "view", cafeteria: c }) },
            { label: "Edit", onClick: (c: Cafeteria) => setDialog({ kind: "edit", cafeteria: c }) },
            { label: "Delete", tone: "danger", onClick: (c: Cafeteria) => setDialog({ kind: "delete", cafeteria: c }) },
        ]
        : undefined;

    return (
        <>
            <ResourcePage
                title={isAdmin ? "Cafeterias" : "My cafeteria"}
                description={
                    isAdmin
                        ? "Create and manage campus cafeterias. A cafeteria is open until it is deleted."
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
                    noMatch: { title: "No cafeterias match your search", hint: "Try a different name or phone number." },
                }}
            >
                {isAdmin && dialog?.kind === "create" && (
                    <ResourceFormDialog
                        title="New cafeteria"
                        submitLabel="Create cafeteria"
                        fields={fields}
                        initialValues={{ name: "", phone: "" }}
                        onSubmit={async (values: CafeteriaFormValues) => {
                            const duplicate = duplicateFieldError(values);
                            if (duplicate) throw duplicate;
                            const created = await cafeteriasApi
                                .create({ name: values.name, phone: values.phone })
                                .catch((error: unknown) => {
                                    throw asFieldConflict(error);
                                });
                            historyStore.recordAdminAction({
                                actorName: user.fullName,
                                actorEmail: user.email,
                                action: "CREATE",
                                entity: "CAFETERIA",
                                targetLabel: created.name,
                                status: "AVAILABLE",
                                details: `Created cafeteria "${created.name}" (${created.phone}).`,
                            });
                            return created;
                        }}
                        onSaved={(c: Cafeteria) => done(`Created ${c.name}.`)}
                        onClose={() => setDialog(null)}
                    />
                )}

                {isAdmin && dialog?.kind === "view" && (
                    <CafeteriaDetailsDialog
                        cafeteria={dialog.cafeteria}
                        statusLabel={dialog.cafeteria.pausedAt != null ? "Paused" : getCafeteriaOpenStatus(dialog.cafeteria) === "OPEN" ? "Open" : "Closed"}
                        onClose={() => setDialog(null)}
                        onEdit={() => setDialog({ kind: "edit", cafeteria: dialog.cafeteria })}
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
                        }}
                        onSubmit={async (values: CafeteriaFormValues) => {
                            const duplicate = duplicateFieldError(values, dialog.cafeteria.cafeteriaId);
                            if (duplicate) throw duplicate;
                            const updated = await cafeteriasApi
                                .update(dialog.cafeteria.cafeteriaId, { name: values.name, phone: values.phone })
                                .catch((error: unknown) => {
                                    throw asFieldConflict(error);
                                });
                            historyStore.recordAdminAction({
                                actorName: user.fullName,
                                actorEmail: user.email,
                                action: "UPDATE",
                                entity: "CAFETERIA",
                                targetLabel: updated.name,
                                status: "AVAILABLE",
                                details: `Updated cafeteria "${updated.name}" (${updated.phone}).`,
                            });
                            return updated;
                        }}
                        onSaved={(c: Cafeteria) => done(`Saved ${c.name}.`)}
                        footerExtra={
                            dialog.cafeteria.pausedAt != null ? (
                                <Button type="button" variant="secondary" onClick={() => void togglePause()} disabled={pauseBusy}>
                                    {pauseBusy ? "Resuming…" : "Resume cafeteria"}
                                </Button>
                            ) : (
                                <Button type="button" variant="danger" onClick={() => setPauseConfirmOpen(true)} disabled={pauseBusy}>
                                    {pauseBusy ? "Pausing…" : "Pause cafeteria"}
                                </Button>
                            )
                        }
                        onClose={() => setDialog(null)}
                    />
                )}

                {isAdmin && dialog?.kind === "edit" && pauseConfirmOpen && (
                    <ConfirmDialog
                        title="Pause this cafeteria?"
                        confirmLabel="Pause cafeteria"
                        confirmVariant="danger"
                        onConfirm={togglePause}
                        onClose={() => setPauseConfirmOpen(false)}
                    >
                        <p>
                            Customers will still see <strong>{dialog.cafeteria.name}</strong> marked as paused, but it
                            will not accept new orders. Existing orders are unaffected.
                        </p>
                    </ConfirmDialog>
                )}

                {isAdmin && dialog?.kind === "delete" && (
                    <ConfirmDialog
                        title="Delete cafeteria"
                        confirmLabel="Delete cafeteria"
                        onClose={() => setDialog(null)}
                        onConfirm={async () => {
                            await cafeteriasApi.remove(dialog.cafeteria.cafeteriaId);

                            historyStore.markCafeteriaEmployeesOutOfWork(dialog.cafeteria.cafeteriaId);
                            historyStore.markAdminTargetUnavailable(dialog.cafeteria.name, "CAFETERIA");
                            historyStore.recordAdminAction({
                                actorName: user.fullName,
                                actorEmail: user.email,
                                action: "DELETE",
                                entity: "CAFETERIA",
                                targetLabel: dialog.cafeteria.name,
                                status: "NOT_AVAILABLE",
                                details: `Deleted cafeteria "${dialog.cafeteria.name}" (#${dialog.cafeteria.cafeteriaId}) and cancelled any pending orders.`,
                            });

                            done(`Deleted ${dialog.cafeteria.name}.`);
                        }}
                    >
                        <p>
                            Delete <strong>{dialog.cafeteria.name}</strong>? Any pending orders on this cafeteria will be
                            cancelled automatically, its employees marked out of work, and the cafeteria removed from the list.
                        </p>
                    </ConfirmDialog>
                )}
            </ResourcePage>
        </>
    );
}

function CafeteriaDetailsDialog({
                                    cafeteria,
                                    statusLabel,
                                    onClose,
                                    onEdit,
                                }: {
    cafeteria: Cafeteria;
    statusLabel: string;
    onClose: () => void;
    onEdit: () => void;
}) {
    const detail = useAsync((signal) => cafeteriasApi.get(cafeteria.cafeteriaId, signal), [cafeteria.cafeteriaId]);

    return (
        <Dialog
            title="Cafeteria details"
            onClose={onClose}
            footer={
                <>
                    <Button type="button" variant="secondary" onClick={onClose}>
                        Close
                    </Button>
                    <Button type="button" onClick={onEdit}>
                        Edit
                    </Button>
                </>
            }
        >
            <dl className="space-y-3 text-sm">
                {[
                    ["ID", `#${cafeteria.cafeteriaId}`],
                    ["Name", cafeteria.name],
                    ["Phone", cafeteria.phone],
                    ["Created", formatDate(cafeteria.createdAt)],
                    ["Status", statusLabel],
                ].map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4 border-b border-(--line) pb-2">
                        <dt className="text-muted">{label}</dt>
                        <dd className="font-medium text-ink">{value}</dd>
                    </div>
                ))}
            </dl>

            <h3 className="mt-5 text-xs font-semibold tracking-wider text-muted uppercase">Employees</h3>
            <div className="mt-2">
                <AsyncView state={detail} onRetry={detail.reload}>
                    {(d: CafeteriaDetail) =>
                        d.employees.length === 0 ? (
                            <p className="text-sm text-muted">No employees assigned to this cafeteria.</p>
                        ) : (
                            <ul className="rounded-xl border border-(--line)">
                                {d.employees.map((emp, idx) => (
                                    <li
                                        key={emp.id}
                                        className={`px-3.5 py-2.5 text-sm ${idx > 0 ? "border-t border-(--line)" : ""}`}
                                    >
                                        <p className="font-medium text-ink">{emp.fullName}</p>
                                        <p className="text-xs text-muted">{emp.email}</p>
                                    </li>
                                ))}
                            </ul>
                        )
                    }
                </AsyncView>
            </div>
        </Dialog>
    );
}