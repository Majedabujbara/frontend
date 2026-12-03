import { adminApi, type Customer } from "@/api/admin";
import { AsyncView } from "@/components/ui/AsyncView";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAsync } from "@/lib/useAsync";

const columns: Column<Customer>[] = [
  { header: "Name", cell: (c) => c.fullName, className: "font-medium" },
  { header: "Email", cell: (c) => c.email },
  { header: "Phone", cell: (c) => c.phone },
];

// Next: adminApi.customers.create / update / remove.
export function CustomersPage() {
  const customers = useAsync((signal) => adminApi.customers.list(signal), []);

  return (
    <>
      <PageHeader title="Customers" description="Registered customer accounts." />
      <AsyncView state={customers} onRetry={customers.reload}>
        {(rows) => (
          <DataTable rows={rows} columns={columns} rowKey={(c) => c.personId} emptyMessage="No customers yet." />
        )}
      </AsyncView>
    </>
  );
}
