import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { adminApi } from "@/api/admin";
import { paths } from "@/app/paths";
import { AsyncView } from "@/components/ui/AsyncView";
import { BackLink } from "@/components/ui/BackLink";
import { Button } from "@/components/ui/Button";
import { DetailList } from "@/components/ui/DetailList";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/lib/useAsync";
import { EmployeeDialogs, type EmployeeDialogState } from "./EmployeeDialogs";

export function EmployeeDetailView() {
  const employeeId = Number(useParams().employeeId);
  const toast = useToast();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<EmployeeDialogState | null>(null);
  const employee = useAsync((signal) => adminApi.employees.get(employeeId, signal), [employeeId]);

  return (
    <>
      <BackLink to={paths.employees}>All employees</BackLink>
      <AsyncView state={employee} onRetry={employee.reload}>
        {(e) => (
          <>
            <PageHeader
              title={e.fullName}
              actions={
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => setDialog({ kind: "edit", employee: e })}>
                    Edit
                  </Button>
                  <Button variant="secondary" onClick={() => setDialog({ kind: "assign", employee: e })}>
                    Change cafeteria
                  </Button>
                  <Button variant="danger" onClick={() => setDialog({ kind: "delete", employee: e })}>
                    Delete
                  </Button>
                </div>
              }
            />
            <div className="max-w-2xl">
              <DetailList
                items={[
                  { label: "Email", value: e.email },
                  { label: "Phone", value: e.phone },
                  {
                    label: "Cafeteria",
                    value:
                      e.cafeteriaId != null ? (
                        <Link to={paths.cafeteria(e.cafeteriaId)} className="text-brand-dark hover:underline">
                          {e.cafeteriaName}
                        </Link>
                      ) : (
                        <span className="text-muted">Unassigned</span>
                      ),
                  },
                ]}
              />
            </div>
          </>
        )}
      </AsyncView>
      <EmployeeDialogs
        state={dialog}
        onClose={() => setDialog(null)}
        onSaved={(message) => {
          toast.success(message);
          setDialog(null);
          employee.reload();
        }}
        onDeleted={(message) => {
          toast.success(message);
          navigate(paths.employees, { replace: true });
        }}
      />
    </>
  );
}
