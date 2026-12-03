/**
 * Cafeteria staff accounts (ADMIN only — /api/admin/employees).
 *
 * Backend rules reflected here:
 * - an employee is created inside a cafeteria (cafeteriaId is required);
 * - the cafeteria is changed through its own endpoint, and moving an employee to
 *   the cafeteria they're already in is rejected (409), so it isn't offered;
 * - an admin can't change an employee's password (only the employee can).
 */
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { adminApi, type Employee } from "@/api/admin";
import { cafeteriasApi, type Cafeteria } from "@/api/cafeterias";
import { paths } from "@/app/paths";
import { Alert } from "@/components/ui/Alert";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { ResourceDetailsDialog } from "@/components/layout/ResourceDetailsDialog";
import { ResourceFormDialog } from "@/components/layout/ResourceFormDialog";
import { ResourcePage } from "@/components/layout/ResourcePage";
import { pickFromList, type Column, type FilterConfig, type FormField } from "@/components/layout/resource";
import { mapAsync, useAsync } from "@/lib/useAsync";
import { useViewParam } from "@/lib/useViewParam";

type EmployeeForm = { fullName: string; email: string; phone: string; password: string; cafeteriaId: string };

type DialogState =
  | { kind: "create" }
  | { kind: "edit"; employee: Employee }
  | { kind: "assign"; employee: Employee }
  | { kind: "delete"; employee: Employee };

const UNASSIGNED = "none";

function CafeteriaName({ employee }: { employee: Employee }) {
  if (employee.cafeteriaId == null) return <span className="text-muted">Unassigned</span>;
  return (
    <Link to={paths.cafeteria(employee.cafeteriaId)} className="text-brand-dark hover:underline">
      {employee.cafeteriaName}
    </Link>
  );
}

const columns: Column<Employee>[] = [
  { header: "Name", cell: (e) => e.fullName, className: "font-medium" },
  { header: "Email", cell: (e) => e.email },
  { header: "Phone", cell: (e) => e.phone },
  { header: "Cafeteria", cell: (e) => <CafeteriaName employee={e} /> },
];

// CreateEmployeeRequest / UpdateEmployeeRequest
const identityFields: FormField<EmployeeForm>[] = [
  { name: "fullName", label: "Full name", required: true, minLength: 3, maxLength: 75 },
  { name: "email", label: "Email", type: "email", required: true, hint: "Employee emails must end with @emp.com." },
  { name: "phone", label: "Phone", type: "tel", required: true, placeholder: "07XXXXXXXX", hint: "10 digits starting with 077, 078 or 079." },
];
const passwordField: FormField<EmployeeForm> = {
  name: "password",
  label: "Password",
  type: "password",
  autoComplete: "new-password",
  required: true,
  minLength: 8,
  hint: "At least 8 characters. Only the employee can change it later.",
};

const toOptions = (cafeterias: readonly Cafeteria[]) =>
  cafeterias.map((c) => ({ value: String(c.cafeteriaId), label: c.name }));

const formValues = (e: Employee | null, cafeteriaId = ""): EmployeeForm => ({
  fullName: e?.fullName ?? "",
  email: e?.email ?? "",
  phone: e?.phone ?? "",
  password: "",
  cafeteriaId,
});

export function EmployeePage() {
  const toast = useToast();
  const view = useViewParam();
  const [searchParams] = useSearchParams();
  const [dialog, setDialog] = useState<DialogState | null>(null);

  // Cafeterias feed the filter, the create form and the reassign form.
  const data = useAsync(async (signal) => {
    const [employees, cafeterias] = await Promise.all([adminApi.employees.list(signal), cafeteriasApi.list(signal)]);
    return { employees, cafeterias };
  }, []);
  const employees = mapAsync(data, (d) => d.employees);
  const cafeterias = data.status === "success" ? data.data.cafeterias : [];
  const viewed = view.viewId ? pickFromList(employees, (e) => String(e.id) === view.viewId) : null;

  const filters: FilterConfig<Employee>[] = [
    {
      name: "cafeteria",
      label: "Filter by cafeteria",
      allLabel: "All cafeterias",
      options: [
        ...toOptions(cafeterias),
        ...(employees.status === "success" && employees.data.some((e) => e.cafeteriaId == null)
          ? [{ value: UNASSIGNED, label: "Unassigned" }]
          : []),
      ],
      matches: (e, value) => (value === UNASSIGNED ? e.cafeteriaId == null : String(e.cafeteriaId) === value),
    },
  ];

  function done(message: string) {
    toast.success(message);
    setDialog(null);
    data.reload();
  }

  const edit = (employee: Employee) => setDialog({ kind: "edit", employee });
  const assign = (employee: Employee) => setDialog({ kind: "assign", employee });
  const remove = (employee: Employee) => setDialog({ kind: "delete", employee });

  // "New employee" from a cafeteria-filtered list (e.g. linked from a cafeteria) preselects it.
  const filteredCafeteria = searchParams.get("cafeteria") ?? "";
  const presetCafeteria = cafeterias.some((c) => String(c.cafeteriaId) === filteredCafeteria) ? filteredCafeteria : "";
  // Reassign targets: every cafeteria except the current one.
  const alternatives = dialog?.kind === "assign" ? cafeterias.filter((c) => c.cafeteriaId !== dialog.employee.cafeteriaId) : [];

  return (
    <ResourcePage
      title="Employees"
      description="Cafeteria staff accounts and their assignments."
      primaryAction={data.status === "success" ? { label: "New employee", onClick: () => setDialog({ kind: "create" }) } : undefined}
      list={employees}
      onRetry={data.reload}
      table={{
        columns,
        rowKey: (e) => e.id,
        searchFields: (e) => [e.fullName, e.email, e.phone],
        searchPlaceholder: "Search name, email or phone",
        filters,
        empty: { title: "No employees yet", hint: "Create an employee and assign them to a cafeteria." },
        rowActions: [
          { label: "View", onClick: (e) => view.open(e.id) },
          { label: "Edit", onClick: edit },
          { label: "Move", onClick: assign },
          { label: "Delete", onClick: remove, tone: "danger" },
        ],
      }}
    >
      {viewed && (
        <ResourceDetailsDialog
          title="Employee"
          record={viewed}
          onClose={view.close}
          items={(e) => [
            { label: "Name", value: e.fullName },
            { label: "Email", value: e.email },
            { label: "Phone", value: e.phone },
            { label: "Cafeteria", value: <CafeteriaName employee={e} /> },
          ]}
          actions={(e) => [
            { label: "Edit", onClick: () => edit(e) },
            { label: "Change cafeteria", onClick: () => assign(e) },
            { label: "Delete", onClick: () => remove(e), tone: "danger" },
          ]}
        />
      )}

      {dialog?.kind === "create" && (
        <ResourceFormDialog
          title="New employee"
          submitLabel="Create employee"
          fields={[
            ...identityFields,
            passwordField,
            { name: "cafeteriaId", label: "Cafeteria", type: "select", required: true, options: toOptions(cafeterias) },
          ]}
          initialValues={formValues(null, presetCafeteria)}
          notice={
            cafeterias.length === 0 && (
              <Alert tone="info">Every employee must belong to a cafeteria. Create a cafeteria first.</Alert>
            )
          }
          submitDisabled={cafeterias.length === 0}
          onSubmit={({ cafeteriaId, ...values }) => adminApi.employees.create({ ...values, cafeteriaId: Number(cafeteriaId) })}
          onSaved={(e) => done(`Created ${e.fullName}.`)}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === "edit" && (
        <ResourceFormDialog
          title="Edit employee"
          submitLabel="Save changes"
          fields={identityFields}
          initialValues={formValues(dialog.employee)}
          onSubmit={({ fullName, email, phone }) => adminApi.employees.update(dialog.employee.id, { fullName, email, phone })}
          onSaved={(e) => done(`Saved ${e.fullName}.`)}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === "assign" && (
          <ResourceFormDialog
            title={`Change cafeteria for ${dialog.employee.fullName}`}
            submitLabel="Move employee"
            fields={[{ name: "cafeteriaId", label: "New cafeteria", type: "select", required: true, options: toOptions(alternatives) }]}
            initialValues={{ cafeteriaId: "" }}
            notice={
              <p className="text-sm text-muted">
                Currently assigned to: <strong className="text-ink">{dialog.employee.cafeteriaName ?? "no cafeteria"}</strong>
                {alternatives.length === 0 && " — there is no other cafeteria to move them to."}
              </p>
            }
            submitDisabled={alternatives.length === 0}
            onSubmit={({ cafeteriaId }) => adminApi.employees.assignCafeteria(dialog.employee.id, Number(cafeteriaId))}
            onSaved={(e) => done(`Moved ${e.fullName} to ${e.cafeteriaName ?? "the new cafeteria"}.`)}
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
            view.close();
            done(`Deleted ${dialog.employee.fullName}.`);
          }}
        >
          <p>
            Delete <strong>{dialog.employee.fullName}</strong>? They will be signed out and will no longer be able to
            sign in.
          </p>
        </ConfirmDialog>
      )}
    </ResourcePage>
  );
}
