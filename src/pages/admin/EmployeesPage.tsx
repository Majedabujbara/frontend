import { adminApi, type Employee } from "@/api/admin";
import { AsyncView } from "@/components/ui/AsyncView";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAsync } from "@/lib/useAsync";

const columns: Column<Employee>[] = [
  { header: "Name", cell: (e) => e.fullName, className: "font-medium" },
  { header: "Email", cell: (e) => e.email },
  { header: "Phone", cell: (e) => e.phone },
  { header: "Cafeteria", cell: (e) => e.cafeteriaName ?? <span className="text-muted">Unassigned</span> },
];

// Next: adminApi.employees.create / update / assignCafeteria / remove.
export function EmployeesPage() {
  const employees = useAsync((signal) => adminApi.employees.list(signal), []);

  return (
    <>
      <PageHeader title="Employees" description="Cafeteria staff and their assignments." />
      <AsyncView state={employees} onRetry={employees.reload}>
        {(rows) => <DataTable rows={rows} columns={columns} rowKey={(e) => e.id} emptyMessage="No employees yet." />}
      </AsyncView>
    </>
  );
}
