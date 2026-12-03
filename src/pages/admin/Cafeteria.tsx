/**
 * Cafeterias — every signed-in role (GET /api/cafeterias is open to all).
 *
 * - ADMIN: create, edit, delete (writes are ADMIN-only on the backend).
 * - CUSTOMER: read-only.
 * - EMPLOYEE: read-only; the backend returns only their own cafeteria.
 *
 * Deleting a cafeteria also soft-deletes its employees and ends their sessions,
 * so the record is fetched first and the confirmation states how many.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { cafeteriasApi, type Cafeteria, type CafeteriaDetail, type CafeteriaEmployee } from "@/api/cafeterias";
import { paths } from "@/app/paths";
import { useCurrentUser } from "@/auth/AuthContext";
import { permissions } from "@/auth/permissions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { ResourceDetailsDialog } from "@/components/layout/ResourceDetailsDialog";
import { ResourceFormDialog } from "@/components/layout/ResourceFormDialog";
import { ResourcePage } from "@/components/layout/ResourcePage";
import type { Column, FormField, RowAction } from "@/components/layout/resource";
import { formatDate } from "@/lib/format";
import { parseRouteId } from "@/lib/parseRouteId";
import { useAsync } from "@/lib/useAsync";
import { useViewParam } from "@/lib/useViewParam";

type CafeteriaForm = { name: string; phone: string };

type DialogState =
  | { kind: "create" }
  | { kind: "edit"; cafeteria: { cafeteriaId: number; name: string; phone: string } }
  | { kind: "delete"; cafeteria: { cafeteriaId: number; name: string } };

const columns: Column<Cafeteria>[] = [
  { header: "Name", cell: (c) => c.name, className: "font-medium" },
  { header: "Phone", cell: (c) => c.phone },
  { header: "Created", cell: (c) => formatDate(c.createdAt) },
];

// CreateCafeteriaRequest / UpdateCafeteriaRequest
const fields: FormField<CafeteriaForm>[] = [
  { name: "name", label: "Name", required: true, minLength: 2, maxLength: 100, hint: "Letters only, single spaces between words. Must be unique." },
  { name: "phone", label: "Phone", type: "tel", required: true, placeholder: "07XXXXXXXX", hint: "10 digits starting with 077, 078 or 079. Must be unique." },
];

export function CafeteriaPage() {
  const user = useCurrentUser();
  const canManage = permissions.manageCafeterias(user.role);
  const canManageEmployees = permissions.manageEmployees(user.role);
  const toast = useToast();
  const view = useViewParam();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const cafeterias = useAsync((signal) => cafeteriasApi.list(signal), []);

  // One full record (with its employees) serves both the details dialog and the
  // delete confirmation. parseRouteId rejects a malformed ?view= before any request.
  const focusId = dialog?.kind === "delete" ? String(dialog.cafeteria.cafeteriaId) : view.viewId;
  const focused = useAsync(async (signal) => cafeteriasApi.get(parseRouteId(focusId ?? undefined), signal), [focusId]);

  function done(message: string) {
    toast.success(message);
    setDialog(null);
    cafeterias.reload();
    focused.reload();
  }

  const edit = (c: Extract<DialogState, { kind: "edit" }>["cafeteria"]) => setDialog({ kind: "edit", cafeteria: c });
  const remove = (c: { cafeteriaId: number; name: string }) => setDialog({ kind: "delete", cafeteria: c });

  const rowActions: RowAction<Cafeteria>[] = [{ label: "View", onClick: (c) => view.open(c.cafeteriaId) }];
  if (canManage) {
    rowActions.push({ label: "Edit", onClick: edit }, { label: "Delete", onClick: remove, tone: "danger" });
  }

  const staffColumns: Column<CafeteriaEmployee>[] = [
    {
      header: "Name",
      cell: (e) =>
        canManageEmployees ? (
          <Link to={paths.employee(e.id)} className="font-medium text-brand-dark hover:underline">
            {e.fullName}
          </Link>
        ) : (
          <span className="font-medium">{e.fullName}</span>
        ),
    },
    { header: "Email", cell: (e) => e.email },
    { header: "Phone", cell: (e) => e.phone },
  ];

  return (
    <ResourcePage
      title="Cafeterias"
      description={canManage ? "Create and manage campus cafeterias." : "Campus cafeterias and how to reach them."}
      primaryAction={canManage ? { label: "New cafeteria", onClick: () => setDialog({ kind: "create" }) } : undefined}
      list={cafeterias}
      onRetry={cafeterias.reload}
      table={{
        columns,
        rowKey: (c) => c.cafeteriaId,
        searchFields: (c) => [c.name, c.phone],
        searchPlaceholder: "Search by name or phone",
        empty: {
          title: "No cafeterias yet",
          hint: canManage ? "Create the first cafeteria to start assigning employees." : "Check back later.",
        },
        rowActions,
      }}
    >
      {view.viewId && (
        <ResourceDetailsDialog<CafeteriaDetail>
          title="Cafeteria"
          record={focused}
          onRetry={focused.reload}
          onClose={view.close}
          items={(c) => [
            { label: "Name", value: c.name },
            { label: "Phone", value: c.phone },
            { label: "Created", value: formatDate(c.createdAt) },
            { label: "Employees", value: c.employees.length },
          ]}
          actions={(c) =>
            canManage
              ? [
                  { label: "Edit", onClick: () => edit(c) },
                  { label: "Delete", onClick: () => remove(c), tone: "danger" },
                ]
              : []
          }
        >
          {(c) => (
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">Staff</h3>
                {canManageEmployees && (
                  <Link to={paths.employeesOf(c.cafeteriaId)} className="text-sm text-brand-dark hover:underline">
                    Manage employees →
                  </Link>
                )}
              </div>
              {c.employees.length === 0 ? (
                <EmptyState title="No employees assigned" />
              ) : (
                <DataTable rows={c.employees} columns={staffColumns} rowKey={(e) => e.id} />
              )}
            </section>
          )}
        </ResourceDetailsDialog>
      )}

      {dialog?.kind === "create" && (
        <ResourceFormDialog
          title="New cafeteria"
          submitLabel="Create cafeteria"
          fields={fields}
          initialValues={{ name: "", phone: "" }}
          onSubmit={(values) => cafeteriasApi.create(values)}
          onSaved={(c) => done(`Created ${c.name}.`)}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === "edit" && (
        <ResourceFormDialog
          title="Edit cafeteria"
          submitLabel="Save changes"
          fields={fields}
          initialValues={{ name: dialog.cafeteria.name, phone: dialog.cafeteria.phone }}
          onSubmit={(values) => cafeteriasApi.update(dialog.cafeteria.cafeteriaId, values)}
          onSaved={(c) => done(`Saved ${c.name}.`)}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === "delete" && (
        <ConfirmDialog
          title="Delete cafeteria"
          confirmLabel="Delete cafeteria"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await cafeteriasApi.remove(dialog.cafeteria.cafeteriaId);
            view.close();
            done(`Deleted ${dialog.cafeteria.name}.`);
          }}
        >
          <p>
            Delete <strong>{dialog.cafeteria.name}</strong>?
          </p>
          {focused.status === "loading" && <Spinner label="Checking assigned employees" />}
          {focused.status === "success" &&
            (focused.data.employees.length === 0 ? (
              <p className="text-muted">No employees are assigned to it.</p>
            ) : (
              <p className="text-danger">
                {focused.data.employees.length === 1
                  ? "1 employee is assigned to it. Their account will also be deleted and signed out."
                  : `${focused.data.employees.length} employees are assigned to it. Their accounts will also be deleted and signed out.`}
              </p>
            ))}
          {focused.status === "error" && (
            <p className="text-danger">Any employees assigned to it will also be deleted and signed out.</p>
          )}
        </ConfirmDialog>
      )}
    </ResourcePage>
  );
}
