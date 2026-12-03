import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { cafeteriasApi, type CafeteriaDetail, type CafeteriaEmployee } from "@/api/cafeterias";
import { paths } from "@/app/paths";
import { useCurrentUser } from "@/auth/AuthContext";
import { permissions } from "@/auth/permissions";
import { AsyncView } from "@/components/ui/AsyncView";
import { BackLink } from "@/components/ui/BackLink";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { DetailList } from "@/components/ui/DetailList";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";
import { EmployeeFormDialog } from "../employee/EmployeeFormDialog";
import { CafeteriaFormDialog } from "./CafeteriaFormDialog";
import { DeleteCafeteriaDialog } from "./DeleteCafeteriaDialog";

type DialogState = "edit" | "delete" | "add-employee";

/** GET /api/cafeterias/{id}: the cafeteria plus its active employees. */
export function CafeteriaDetailView() {
  const cafeteriaId = Number(useParams().cafeteriaId);
  const user = useCurrentUser();
  const detail = useAsync((signal) => cafeteriasApi.get(cafeteriaId, signal), [cafeteriaId]);
  // An employee's only cafeteria is this page; the list view adds nothing for them.
  const showBackLink = user.role !== "EMPLOYEE";

  return (
    <>
      {showBackLink && <BackLink to={paths.cafeterias}>All cafeterias</BackLink>}
      <AsyncView state={detail} onRetry={detail.reload}>
        {(cafeteria) => <CafeteriaDetailContent cafeteria={cafeteria} onChanged={detail.reload} />}
      </AsyncView>
    </>
  );
}

function CafeteriaDetailContent({ cafeteria, onChanged }: { cafeteria: CafeteriaDetail; onChanged: () => void }) {
  const user = useCurrentUser();
  const canManage = permissions.manageCafeterias(user.role);
  const canManageEmployees = permissions.manageEmployees(user.role);
  const toast = useToast();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<DialogState | null>(null);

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
    <>
      <PageHeader
        title={cafeteria.name}
        actions={
          canManage && (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setDialog("edit")}>
                Edit
              </Button>
              <Button variant="danger" onClick={() => setDialog("delete")}>
                Delete
              </Button>
            </div>
          )
        }
      />

      <div className="max-w-2xl">
        <DetailList
          items={[
            { label: "Phone", value: cafeteria.phone },
            { label: "Created", value: formatDate(cafeteria.createdAt) },
            { label: "Employees", value: cafeteria.employees.length },
          ]}
        />
      </div>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Staff</h2>
          {canManageEmployees && (
            <Button size="sm" onClick={() => setDialog("add-employee")}>
              Add employee
            </Button>
          )}
        </div>
        {cafeteria.employees.length === 0 ? (
          <EmptyState title="No employees assigned" />
        ) : (
          <DataTable rows={cafeteria.employees} columns={staffColumns} rowKey={(e) => e.id} />
        )}
      </section>

      {dialog === "edit" && (
        <CafeteriaFormDialog
          cafeteria={cafeteria}
          onClose={() => setDialog(null)}
          onSaved={(c) => {
            toast.success(`Saved ${c.name}.`);
            setDialog(null);
            onChanged();
          }}
        />
      )}
      {dialog === "delete" && (
        <DeleteCafeteriaDialog
          cafeteria={cafeteria}
          onClose={() => setDialog(null)}
          onDeleted={() => {
            toast.success(`Deleted ${cafeteria.name}.`);
            navigate(paths.cafeterias, { replace: true });
          }}
        />
      )}
      {dialog === "add-employee" && (
        <EmployeeFormDialog
          fixedCafeteria={cafeteria}
          onClose={() => setDialog(null)}
          onSaved={(e) => {
            toast.success(`Added ${e.fullName} to ${cafeteria.name}.`);
            setDialog(null);
            onChanged();
          }}
        />
      )}
    </>
  );
}
