import { useState } from "react";
import { Link } from "react-router-dom";
import { adminApi, type Employee } from "@/api/admin";
import { cafeteriasApi, type Cafeteria } from "@/api/cafeterias";
import { paths } from "@/app/paths";
import { AsyncView } from "@/components/ui/AsyncView";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterSelect, ListToolbar } from "@/components/ui/ListToolbar";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/lib/useAsync";
import { useListQuery } from "@/lib/useListQuery";
import { EmployeeDialogs, type EmployeeDialogState } from "./EmployeeDialogs";

const UNASSIGNED = "none";

export function EmployeeListView() {
  const toast = useToast();
  const [dialog, setDialog] = useState<EmployeeDialogState | null>(null);
  const data = useAsync(async (signal) => {
    const [employees, cafeterias] = await Promise.all([adminApi.employees.list(signal), cafeteriasApi.list(signal)]);
    return { employees, cafeterias };
  }, []);

  function done(message: string) {
    toast.success(message);
    setDialog(null);
    data.reload();
  }

  return (
    <>
      <PageHeader
        title="Employees"
        description="Cafeteria staff accounts and their assignments."
        actions={<Button onClick={() => setDialog({ kind: "create" })}>New employee</Button>}
      />
      <AsyncView state={data} onRetry={data.reload}>
        {({ employees, cafeterias }) => (
          <EmployeeTable employees={employees} cafeterias={cafeterias} onAction={setDialog} />
        )}
      </AsyncView>
      <EmployeeDialogs state={dialog} onClose={() => setDialog(null)} onSaved={done} onDeleted={done} />
    </>
  );
}

function EmployeeTable({
  employees,
  cafeterias,
  onAction,
}: {
  employees: Employee[];
  cafeterias: Cafeteria[];
  onAction: (state: EmployeeDialogState) => void;
}) {
  const query = useListQuery(employees, {
    searchFields: (e) => [e.fullName, e.email, e.phone],
    filters: {
      cafeteria: (e, value) => (value === UNASSIGNED ? e.cafeteriaId == null : String(e.cafeteriaId) === value),
    },
  });
  const hasUnassigned = employees.some((e) => e.cafeteriaId == null);

  if (employees.length === 0) {
    return <EmptyState title="No employees yet">Create an employee and assign them to a cafeteria.</EmptyState>;
  }

  const columns: Column<Employee>[] = [
    {
      header: "Name",
      cell: (e) => (
        <Link to={paths.employee(e.id)} className="font-medium text-brand-dark hover:underline">
          {e.fullName}
        </Link>
      ),
    },
    { header: "Email", cell: (e) => e.email },
    { header: "Phone", cell: (e) => e.phone },
    {
      header: "Cafeteria",
      cell: (e) =>
        e.cafeteriaId != null ? (
          <Link to={paths.cafeteria(e.cafeteriaId)} className="hover:underline">
            {e.cafeteriaName}
          </Link>
        ) : (
          <span className="text-muted">Unassigned</span>
        ),
    },
    {
      header: "Actions",
      className: "text-right",
      cell: (e) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => onAction({ kind: "edit", employee: e })}>
            Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onAction({ kind: "assign", employee: e })}>
            Move
          </Button>
          <Button variant="ghost" size="sm" className="text-danger" onClick={() => onAction({ kind: "delete", employee: e })}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <ListToolbar search={query.search} onSearch={query.setSearch} placeholder="Search name, email or phone">
        <FilterSelect label="Filter by cafeteria" value={query.filterValue("cafeteria")} onChange={(v) => query.setFilter("cafeteria", v)}>
          <option value="">All cafeterias</option>
          {cafeterias.map((c) => (
            <option key={c.cafeteriaId} value={c.cafeteriaId}>
              {c.name}
            </option>
          ))}
          {hasUnassigned && <option value={UNASSIGNED}>Unassigned</option>}
        </FilterSelect>
      </ListToolbar>
      {query.total === 0 ? (
        <EmptyState title="No matching employees">
          <Button variant="secondary" size="sm" onClick={query.clear}>
            Clear filters
          </Button>
        </EmptyState>
      ) : (
        <>
          <DataTable rows={query.rows} columns={columns} rowKey={(e) => e.id} />
          <Pagination page={query.page} pageCount={query.pageCount} total={query.total} onPage={query.setPage} />
        </>
      )}
    </>
  );
}
