import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { historyStore, type EmployeeCafeteriaHistoryEntry } from "@/app/history";
import { cafeteriasApi, type Cafeteria } from "@/api/cafeterias";
import { useCurrentUser } from "@/auth/AuthContext";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { ResourceFormDialog } from "@/components/layout/ResourceFormDialog";
import { ResourcePage } from "@/components/layout/ResourcePage";
import type { Column, FormField } from "@/components/layout/resource";
import { useAsync } from "@/lib/useAsync";

export interface EmployeeRecord {
    id: number;
    fullName: string;
    email: string;
    phone: string;
    cafeteriaId: number;
    cafeteriaName?: string;
}

interface EmployeeCreateForm {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    cafeteriaId: string;
}

interface EmployeeEditForm {
    fullName: string;
    phone: string;
    cafeteriaId: string;
}

type DialogState =
    | { kind: "create" }
    | { kind: "edit"; employee: EmployeeRecord }
    | { kind: "delete"; employee: { id: number; fullName: string; cafeteriaId?: number; cafeteriaName?: string } };

const EMPLOYEE_STORAGE_KEY = "luqmatna.admin.employees.v1";
const DELETED_IDS_KEY = "luqmatna.admin.deletedEmployees.v1";

function readStoredEmployees(): EmployeeRecord[] {
    try {
        const raw = localStorage.getItem(EMPLOYEE_STORAGE_KEY);
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as EmployeeRecord[]) : [];
    } catch {
        return [];
    }
}

function writeStoredEmployees(list: EmployeeRecord[]): void {
    try {
        localStorage.setItem(EMPLOYEE_STORAGE_KEY, JSON.stringify(list));
    } catch {
        // Ignore storage quota issues
    }
}

function readDeletedEmployeeIds(): number[] {
    try {
        const raw = localStorage.getItem(DELETED_IDS_KEY);
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed.filter((n) => typeof n === "number") as number[]) : [];
    } catch {
        return [];
    }
}

function writeDeletedEmployeeIds(ids: number[]): void {
    try {
        localStorage.setItem(DELETED_IDS_KEY, JSON.stringify(Array.from(new Set(ids))));
    } catch {
        // Ignore storage quota issues
    }
}

export function EmployeePage() {
    const user = useCurrentUser();
    const isAdmin = user.role === "ADMIN";
    const toast = useToast();
    const [searchParams, setSearchParams] = useSearchParams();
    const [dialog, setDialog] = useState<DialogState | null>(null);

    const cafeterias = useAsync((signal) => cafeteriasApi.list(signal), []);
    const employees = useAsync<EmployeeRecord[]>(async (signal) => {
        const stored = readStoredEmployees();
        const deletedIds = new Set<number>(readDeletedEmployeeIds());
        const merged = new Map<number, EmployeeRecord>();

        const allCafeterias: Cafeteria[] = await cafeteriasApi.list(signal);
        for (const caf of allCafeterias) {
            try {
                const detail = await cafeteriasApi.get(caf.cafeteriaId, signal);
                for (const emp of detail.employees) {
                    if (!deletedIds.has(emp.id)) {
                        merged.set(emp.id, {
                            id: emp.id,
                            fullName: emp.fullName,
                            email: emp.email,
                            phone: emp.phone,
                            cafeteriaId: caf.cafeteriaId,
                            cafeteriaName: caf.name,
                        });
                    }
                }
            } catch {
                // Ignore single cafeteria detail fetch failure
            }
        }

        const historyEntries: EmployeeCafeteriaHistoryEntry[] = historyStore.getEmployeeEntries();
        for (const entry of historyEntries) {
            if (entry.employeeOutOfWork) {
                deletedIds.add(entry.employeeId);
                merged.delete(entry.employeeId);
            } else if (!deletedIds.has(entry.employeeId) && !merged.has(entry.employeeId)) {
                merged.set(entry.employeeId, {
                    id: entry.employeeId,
                    fullName: entry.employeeName,
                    email: entry.employeeEmail,
                    phone: "",
                    cafeteriaId: entry.cafeteriaId,
                    cafeteriaName: entry.cafeteriaName,
                });
            }
        }

        for (const rec of stored) {
            if (!deletedIds.has(rec.id)) {
                merged.set(rec.id, rec);
            }
        }

        return Array.from(merged.values());
    }, []);

    const cafeteriaMap = new Map<number, Cafeteria>();
    if (cafeterias.status === "success") {
        for (const c of cafeterias.data) {
            cafeteriaMap.set(c.cafeteriaId, c);
        }
    }

    const filterCafeteriaParam = searchParams.get("cafeteria");
    const filterCafeteriaId = filterCafeteriaParam ? Number(filterCafeteriaParam) : null;

    const employeeRows: EmployeeRecord[] = employees.status === "success" ? employees.data : [];
    const visibleRows: EmployeeRecord[] =
        filterCafeteriaId != null && !Number.isNaN(filterCafeteriaId)
            ? employeeRows.filter((e: EmployeeRecord) => e.cafeteriaId === filterCafeteriaId)
            : employeeRows;

    const filteredList = {
        ...employees,
        data: visibleRows,
    };

    function done(message: string) {
        toast.success(message);
        setDialog(null);
        employees.reload();
        cafeterias.reload();
    }

    const cafeteriaOptions =
        cafeterias.status === "success"
            ? cafeterias.data.map((c) => ({ value: String(c.cafeteriaId), label: c.name }))
            : [];

    const createFields: FormField<EmployeeCreateForm>[] = [
        { name: "fullName", label: "Full name", required: true, minLength: 2, maxLength: 75 },
        { name: "email", label: "Email", type: "email", required: true },
        { name: "phone", label: "Phone", type: "tel", required: true, placeholder: "07XXXXXXXX" },
        { name: "password", label: "Password", type: "password", required: true, minLength: 8 },
        {
            name: "cafeteriaId",
            label: "Cafeteria",
            type: "select",
            required: true,
            options: cafeteriaOptions,
        },
    ];

    const editFields: FormField<EmployeeEditForm>[] = [
        { name: "fullName", label: "Full name", required: true, minLength: 2, maxLength: 75 },
        { name: "phone", label: "Phone", type: "tel", required: true, placeholder: "07XXXXXXXX" },
        {
            name: "cafeteriaId",
            label: "Cafeteria",
            type: "select",
            required: true,
            options: cafeteriaOptions,
        },
    ];

    const columns: Column<EmployeeRecord>[] = [
        { header: "#ID", cell: (e: EmployeeRecord) => e.id, className: "w-16 text-muted tabular-nums" },
        { header: "Name", cell: (e: EmployeeRecord) => e.fullName, className: "font-medium" },
        { header: "Email", cell: (e: EmployeeRecord) => e.email },
        {
            header: "Cafeteria",
            cell: (e: EmployeeRecord) => e.cafeteriaName ?? cafeteriaMap.get(e.cafeteriaId)?.name ?? `#${e.cafeteriaId}`,
        },
    ];

    return (
        <>
            <ResourcePage
                title="Employees"
                description="Manage staff accounts and assign employees to campus cafeterias."
                primaryAction={{ label: "New employee", onClick: () => setDialog({ kind: "create" }) }}
                list={filteredList}
                onRetry={employees.reload}
                table={{
                    columns,
                    rowId: (e: EmployeeRecord) => e.id,
                    rowActions: [
                        { label: "View", onClick: (e: EmployeeRecord) => setDialog({ kind: "edit", employee: e }) },
                        { label: "Edit", onClick: (e: EmployeeRecord) => setDialog({ kind: "edit", employee: e }) },
                        {
                            label: "Delete",
                            tone: "danger",
                            onClick: (e: EmployeeRecord) =>
                                setDialog({
                                    kind: "delete",
                                    employee: {
                                        id: e.id,
                                        fullName: e.fullName,
                                        cafeteriaId: e.cafeteriaId,
                                        cafeteriaName: e.cafeteriaName ?? cafeteriaMap.get(e.cafeteriaId)?.name,
                                    },
                                }),
                        },
                    ],
                    searchFields: (e: EmployeeRecord) => [e.fullName, e.email, e.cafeteriaName ?? ""],
                    searchPlaceholder: "Search by name, email, or cafeteria",
                    empty: { title: "No employees found", hint: "Create an employee and assign them to a cafeteria." },
                }}
            >
                {filterCafeteriaId != null && !Number.isNaN(filterCafeteriaId) && (
                    <div className="mb-4 flex items-center gap-2 text-xs text-muted">
                        <span>Filtered by cafeteria #{filterCafeteriaId}</span>
                        <button
                            type="button"
                            onClick={() => setSearchParams({})}
                            className="font-medium text-brand-dark hover:underline"
                        >
                            Clear filter
                        </button>
                    </div>
                )}

                {dialog?.kind === "create" && (
                    <ResourceFormDialog
                        title="New employee"
                        submitLabel="Create employee"
                        fields={createFields}
                        initialValues={{
                            fullName: "",
                            email: "",
                            phone: "",
                            password: "",
                            cafeteriaId:
                                filterCafeteriaId != null && !Number.isNaN(filterCafeteriaId)
                                    ? String(filterCafeteriaId)
                                    : (cafeteriaOptions[0]?.value ?? ""),
                        }}
                        onSubmit={async (values) => {
                            const targetCafId = Number(values.cafeteriaId);
                            const cafName = cafeteriaMap.get(targetCafId)?.name ?? `Cafeteria #${targetCafId}`;
                            const currentList = readStoredEmployees();
                            const nextId = currentList.reduce((max, item) => Math.max(max, item.id), 100) + 1;

                            const created: EmployeeRecord = {
                                id: nextId,
                                fullName: values.fullName.trim(),
                                email: values.email.trim(),
                                phone: values.phone.trim(),
                                cafeteriaId: targetCafId,
                                cafeteriaName: cafName,
                            };

                            writeDeletedEmployeeIds(readDeletedEmployeeIds().filter((id) => id !== created.id));
                            writeStoredEmployees([created, ...currentList]);

                            if (isAdmin) {
                                historyStore.recordAdminAction({
                                    actorName: user.fullName,
                                    actorEmail: user.email,
                                    action: "CREATE",
                                    entity: "EMPLOYEE",
                                    targetLabel: created.fullName,
                                    status: "AVAILABLE",
                                    details: `Created employee "${created.fullName}" and assigned to ${cafName}.`,
                                });
                                historyStore.recordAdminAction({
                                    actorName: user.fullName,
                                    actorEmail: user.email,
                                    action: "ASSIGN",
                                    entity: "EMPLOYEE",
                                    targetLabel: created.fullName,
                                    status: "AVAILABLE",
                                    details: `Assigned employee "${created.fullName}" to ${cafName}.`,
                                });
                            }

                            historyStore.recordEmployeeAction({
                                employeeId: created.id,
                                employeeName: created.fullName,
                                employeeEmail: created.email,
                                employeeOutOfWork: false,
                                cafeteriaId: targetCafId,
                                cafeteriaName: cafName,
                                action: "ASSIGNED_TO_CAFETERIA",
                                details: `Assigned to ${cafName}.`,
                            });

                            return created;
                        }}
                        onSaved={(e: EmployeeRecord) => done(`Created ${e.fullName}.`)}
                        onClose={() => setDialog(null)}
                    />
                )}

                {dialog?.kind === "edit" && (
                    <ResourceFormDialog
                        title="Edit employee"
                        submitLabel="Save changes"
                        fields={editFields}
                        initialValues={{
                            fullName: dialog.employee.fullName,
                            phone: dialog.employee.phone,
                            cafeteriaId: String(dialog.employee.cafeteriaId),
                        }}
                        onSubmit={async (values) => {
                            const prevCafId = dialog.employee.cafeteriaId;
                            const nextCafId = Number(values.cafeteriaId);
                            const nextCafName = cafeteriaMap.get(nextCafId)?.name ?? `Cafeteria #${nextCafId}`;

                            const updated: EmployeeRecord = {
                                ...dialog.employee,
                                fullName: values.fullName.trim(),
                                phone: values.phone.trim(),
                                cafeteriaId: nextCafId,
                                cafeteriaName: nextCafName,
                            };

                            const currentList = readStoredEmployees();
                            const exists = currentList.some((item) => item.id === updated.id);
                            const nextList = exists
                                ? currentList.map((item) => (item.id === updated.id ? updated : item))
                                : [updated, ...currentList];
                            writeStoredEmployees(nextList);

                            if (isAdmin) {
                                historyStore.recordAdminAction({
                                    actorName: user.fullName,
                                    actorEmail: user.email,
                                    action: "UPDATE",
                                    entity: "EMPLOYEE",
                                    targetLabel: updated.fullName,
                                    status: "AVAILABLE",
                                    details: `Updated employee "${updated.fullName}" (${updated.phone}).`,
                                });

                                if (prevCafId !== nextCafId) {
                                    historyStore.recordAdminAction({
                                        actorName: user.fullName,
                                        actorEmail: user.email,
                                        action: "ASSIGN",
                                        entity: "EMPLOYEE",
                                        targetLabel: updated.fullName,
                                        status: "AVAILABLE",
                                        details: `Reassigned "${updated.fullName}" from #${prevCafId} to ${nextCafName}.`,
                                    });
                                }
                            }

                            if (prevCafId !== nextCafId) {
                                historyStore.reassignEmployeeHistoryCafeteria(
                                    updated.id,
                                    nextCafId,
                                    nextCafName,
                                    updated.fullName,
                                );
                            }

                            return updated;
                        }}
                        onSaved={(e: EmployeeRecord) => done(`Saved ${e.fullName}.`)}
                        onClose={() => setDialog(null)}
                    />
                )}

                {dialog?.kind === "delete" && (
                    <ConfirmDialog
                        title="Delete employee"
                        confirmLabel="Delete employee"
                        onClose={() => setDialog(null)}
                        onConfirm={async () => {
                            const remaining = readStoredEmployees().filter((e) => e.id !== dialog.employee.id);
                            writeStoredEmployees(remaining);
                            writeDeletedEmployeeIds([...readDeletedEmployeeIds(), dialog.employee.id]);

                            if (isAdmin) {
                                historyStore.markEmployeeOutOfWork(dialog.employee.id, dialog.employee.fullName);
                                historyStore.markAdminTargetUnavailable(dialog.employee.fullName, "EMPLOYEE");
                                historyStore.recordAdminAction({
                                    actorName: user.fullName,
                                    actorEmail: user.email,
                                    action: "DELETE",
                                    entity: "EMPLOYEE",
                                    targetLabel: dialog.employee.fullName,
                                    status: "NOT_AVAILABLE",
                                    details: `Deleted employee "${dialog.employee.fullName}" (#${dialog.employee.id}).`,
                                });
                            }
                            done(`Deleted ${dialog.employee.fullName}.`);
                        }}
                    >
                        <p>
                            Delete <strong>{dialog.employee.fullName}</strong>? Their cafeteria history will remain preserved and
                            marked out of work.
                        </p>
                    </ConfirmDialog>
                )}
            </ResourcePage>
        </>
    );
}