import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { historyStore } from "@/app/history";
import { adminApi, type Employee } from "@/api/admin";
import { cafeteriasApi, type Cafeteria } from "@/api/cafeterias";
import { ApiError } from "@/api/http";
import { useCurrentUser } from "@/auth/AuthContext";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/Toast";
import { ResourceFormDialog } from "@/components/layout/ResourceFormDialog";
import { ResourcePage } from "@/components/layout/ResourcePage";
import type { Column, FormField } from "@/components/layout/resource";
import { useAsync } from "@/lib/useAsync";

interface EmployeeCreateForm {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    cafeteriaId: string;
}

interface EmployeeEditForm {
    fullName: string;
    email: string;
    phone: string;
    cafeteriaId: string;
}

type DialogState =
    | { kind: "create" }
    | { kind: "view"; employee: Employee }
    | { kind: "edit"; employee: Employee }
    | { kind: "delete"; employee: Employee };

/*
 * Field rules mirror backend person/Admin/dtos/CreateEmployeeRequest.kt and
 * UpdateEmployeeRequest.kt. HTML patterns must match the whole value and use
 * the `v` regex flag, so "-" inside a character class is escaped.
 */
const NAME_PATTERN = "[A-Za-z\\u0600-\\u06FF]{2,}(?: [A-Za-z\\u0600-\\u06FF]{2,})+";
const NAME_TITLE =
    "First and last name, at least 2 letters each, letters only, separated by a single space (5–30 characters).";
const EMAIL_PATTERN = "(?=[a-z0-9._%+\\-]*[a-z])[a-z0-9._%+\\-]+@emp\\.com";
const EMAIL_TITLE = "Lowercase, at least one letter before @ (not numbers only), and must end with @emp.com.";
const PHONE_PATTERN = "07[789][0-9]{7}";
const PHONE_TITLE = "10 digits starting with 077, 078 or 079.";
const PASSWORD_PATTERN = "(?=.*[A-Z])(?=.*\\d)(?=.*[!@#$%\\^&*_`?]).{8,}";
const PASSWORD_TITLE = "At least 8 characters with 1 uppercase letter, 1 digit and 1 special character (!@#$%^&*_`?).";

/** Employees used to be kept only in the browser; drop those leftovers once. */
const LEGACY_STORAGE_KEYS = ["luqmatna.admin.employees.v1", "luqmatna.admin.deletedEmployees.v1"];

function duplicateEmailError(email: string): ApiError {
    const message = `${email} is already used by another account.`;
    return new ApiError(409, message, { email: message });
}

export function EmployeePage() {
    const user = useCurrentUser();
    const isAdmin = user.role === "ADMIN";
    const toast = useToast();
    const [searchParams, setSearchParams] = useSearchParams();
    const [dialog, setDialog] = useState<DialogState | null>(null);

    useEffect(() => {
        for (const key of LEGACY_STORAGE_KEYS) {
            try {
                localStorage.removeItem(key);
            } catch {
                // Storage unavailable: nothing to clean.
            }
        }
    }, []);

    const cafeterias = useAsync((signal) => cafeteriasApi.list(signal), []);
    const employees = useAsync<Employee[]>((signal) => adminApi.employees.list(signal), []);

    const cafeteriaMap = new Map<number, Cafeteria>();
    if (cafeterias.status === "success") {
        for (const c of cafeterias.data) {
            cafeteriaMap.set(c.cafeteriaId, c);
        }
    }

    const cafeteriaLabel = (e: Employee) =>
        e.cafeteriaName ??
        (e.cafeteriaId != null ? (cafeteriaMap.get(e.cafeteriaId)?.name ?? `#${e.cafeteriaId}`) : "Not assigned");

    const filterCafeteriaParam = searchParams.get("cafeteria");
    const filterCafeteriaId = filterCafeteriaParam ? Number(filterCafeteriaParam) : null;
    const hasCafeteriaFilter = filterCafeteriaId != null && !Number.isNaN(filterCafeteriaId);

    const employeeRows: Employee[] = employees.status === "success" ? employees.data : [];
    const visibleRows = hasCafeteriaFilter
        ? employeeRows.filter((e) => e.cafeteriaId === filterCafeteriaId)
        : employeeRows;

    const filteredList = { ...employees, data: visibleRows };

    /** Fast feedback before the request; the backend still rejects duplicates with 409. */
    function emailTaken(email: string, exceptId?: number): boolean {
        const normalized = email.trim().toLowerCase();
        return employeeRows.some((e) => e.id !== exceptId && e.email.toLowerCase() === normalized);
    }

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

    const nameField = {
        label: "Full name",
        required: true,
        minLength: 5,
        maxLength: 30,
        pattern: NAME_PATTERN,
        title: NAME_TITLE,
        hint: "First and last name, letters only.",
    } as const;

    const emailField = {
        label: "Email",
        type: "email",
        required: true,
        maxLength: 35,
        pattern: EMAIL_PATTERN,
        title: EMAIL_TITLE,
        placeholder: "name@emp.com",
        hint: "Must end with @emp.com.",
    } as const;

    const phoneField = {
        label: "Phone",
        type: "tel",
        required: true,
        minLength: 10,
        maxLength: 10,
        pattern: PHONE_PATTERN,
        title: PHONE_TITLE,
        placeholder: "07XXXXXXXX",
        hint: "Starts with 077, 078 or 079.",
    } as const;

    const cafeteriaField = {
        label: "Cafeteria",
        type: "select",
        required: true,
        options: cafeteriaOptions,
    } as const;

    const createFields: FormField<EmployeeCreateForm>[] = [
        { name: "fullName", ...nameField },
        { name: "email", ...emailField },
        { name: "phone", ...phoneField },
        {
            name: "password",
            label: "Password",
            type: "password",
            required: true,
            minLength: 8,
            maxLength: 35,
            pattern: PASSWORD_PATTERN,
            title: PASSWORD_TITLE,
        },
        { name: "cafeteriaId", ...cafeteriaField },
    ];

    const editFields: FormField<EmployeeEditForm>[] = [
        { name: "fullName", ...nameField },
        { name: "email", ...emailField, disabled: true, hint: "Email cannot be changed after creation." },
        { name: "phone", ...phoneField },
        { name: "cafeteriaId", ...cafeteriaField },
    ];

    const columns: Column<Employee>[] = [
        { header: "#ID", cell: (e) => e.id, className: "w-16 text-muted tabular-nums" },
        { header: "Name", cell: (e) => e.fullName, className: "font-medium" },
        { header: "Email", cell: (e) => e.email },
        { header: "Cafeteria", cell: cafeteriaLabel },
    ];

    return (
        <ResourcePage
            title="Employees"
            description="Manage staff accounts and assign employees to campus cafeterias."
            primaryAction={{ label: "New employee", onClick: () => setDialog({ kind: "create" }) }}
            list={filteredList}
            onRetry={employees.reload}
            table={{
                columns,
                rowId: (e) => e.id,
                rowActions: [
                    { label: "View", onClick: (e) => setDialog({ kind: "view", employee: e }) },
                    { label: "Edit", onClick: (e) => setDialog({ kind: "edit", employee: e }) },
                    { label: "Delete", tone: "danger", onClick: (e) => setDialog({ kind: "delete", employee: e }) },
                ],
                searchFields: (e) => [e.fullName, e.email, cafeteriaLabel(e)],
                searchPlaceholder: "Search by name, email, or cafeteria",
                empty: { title: "No employees found", hint: "Create an employee and assign them to a cafeteria." },
            }}
        >
            {hasCafeteriaFilter && (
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

            {dialog?.kind === "view" && (
                <Dialog
                    title="Employee details"
                    onClose={() => setDialog(null)}
                    footer={
                        <>
                            <Button type="button" variant="secondary" onClick={() => setDialog(null)}>
                                Close
                            </Button>
                            <Button type="button" onClick={() => setDialog({ kind: "edit", employee: dialog.employee })}>
                                Edit
                            </Button>
                        </>
                    }
                >
                    <dl className="space-y-3 text-sm">
                        {[
                            ["ID", `#${dialog.employee.id}`],
                            ["Full name", dialog.employee.fullName],
                            ["Email", dialog.employee.email],
                            ["Phone", dialog.employee.phone],
                            ["Cafeteria", cafeteriaLabel(dialog.employee)],
                        ].map(([label, value]) => (
                            <div key={label} className="flex justify-between gap-4 border-b border-(--line) pb-2 last:border-b-0">
                                <dt className="text-muted">{label}</dt>
                                <dd className="font-medium text-ink">{value}</dd>
                            </div>
                        ))}
                    </dl>
                </Dialog>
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
                        cafeteriaId: hasCafeteriaFilter ? String(filterCafeteriaId) : (cafeteriaOptions[0]?.value ?? ""),
                    }}
                    onSubmit={async (values) => {
                        if (emailTaken(values.email)) throw duplicateEmailError(values.email);

                        const created = await adminApi.employees.create({
                            fullName: values.fullName,
                            email: values.email,
                            phone: values.phone,
                            password: values.password,
                            cafeteriaId: Number(values.cafeteriaId),
                        });

                        const cafName = created.cafeteriaName ?? `Cafeteria #${created.cafeteriaId}`;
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
                        }
                        if (created.cafeteriaId != null) {
                            historyStore.recordEmployeeAction({
                                employeeId: created.id,
                                employeeName: created.fullName,
                                employeeEmail: created.email,
                                employeeOutOfWork: false,
                                cafeteriaId: created.cafeteriaId,
                                cafeteriaName: cafName,
                                action: "ASSIGNED_TO_CAFETERIA",
                                details: `Assigned to ${cafName}.`,
                            });
                        }
                        return created;
                    }}
                    onSaved={(e) => done(`Created ${e.fullName}.`)}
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
                        email: dialog.employee.email,
                        phone: dialog.employee.phone,
                        cafeteriaId: dialog.employee.cafeteriaId != null ? String(dialog.employee.cafeteriaId) : "",
                    }}
                    onSubmit={async (values) => {
                        const original = dialog.employee;
                        if (emailTaken(values.email, original.id)) throw duplicateEmailError(values.email);

                        let saved = await adminApi.employees.update(original.id, {
                            fullName: values.fullName,
                            email: values.email,
                            phone: values.phone,
                        });

                        const nextCafId = Number(values.cafeteriaId);
                        const reassigned = original.cafeteriaId !== nextCafId;
                        if (reassigned) {
                            saved = await adminApi.employees.assignCafeteria(original.id, nextCafId);
                        }

                        const nextCafName = saved.cafeteriaName ?? `Cafeteria #${nextCafId}`;
                        if (isAdmin) {
                            historyStore.recordAdminAction({
                                actorName: user.fullName,
                                actorEmail: user.email,
                                action: "UPDATE",
                                entity: "EMPLOYEE",
                                targetLabel: saved.fullName,
                                status: "AVAILABLE",
                                details: `Updated employee "${saved.fullName}" (${saved.phone}).`,
                            });
                            if (reassigned) {
                                historyStore.recordAdminAction({
                                    actorName: user.fullName,
                                    actorEmail: user.email,
                                    action: "ASSIGN",
                                    entity: "EMPLOYEE",
                                    targetLabel: saved.fullName,
                                    status: "AVAILABLE",
                                    details: `Reassigned "${saved.fullName}" from #${original.cafeteriaId} to ${nextCafName}.`,
                                });
                            }
                        }
                        if (reassigned) {
                            historyStore.reassignEmployeeHistoryCafeteria(saved.id, nextCafId, nextCafName, saved.fullName);
                        }
                        return saved;
                    }}
                    onSaved={(e) => done(`Saved ${e.fullName}.`)}
                    onClose={() => setDialog(null)}
                />
            )}

            {dialog?.kind === "delete" && (
                <ConfirmDialog
                    title="Delete employee"
                    confirmLabel="Delete employee"
                    onClose={() => setDialog(null)}
                    onConfirm={async () => {
                        await adminApi.employees.remove(dialog.employee.id);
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
    );
}
