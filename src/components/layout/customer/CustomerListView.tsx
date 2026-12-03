import { useState } from "react";
import { Link } from "react-router-dom";
import { adminApi, type Customer } from "@/api/admin";
import { paths } from "@/app/paths";
import { AsyncView } from "@/components/ui/AsyncView";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListToolbar } from "@/components/ui/ListToolbar";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/lib/useAsync";
import { useListQuery } from "@/lib/useListQuery";
import { CustomerDialogs, type CustomerDialogState } from "./CustomerDialogs";

export function CustomerListView() {
  const toast = useToast();
  const [dialog, setDialog] = useState<CustomerDialogState | null>(null);
  const customers = useAsync((signal) => adminApi.customers.list(signal), []);

  function done(message: string) {
    toast.success(message);
    setDialog(null);
    customers.reload();
  }

  return (
    <>
      <PageHeader
        title="Customers"
        description="Customer accounts, whether self-registered or created by an administrator."
        actions={<Button onClick={() => setDialog({ kind: "create" })}>New customer</Button>}
      />
      <AsyncView state={customers} onRetry={customers.reload}>
        {(rows) => <CustomerTable customers={rows} onAction={setDialog} />}
      </AsyncView>
      <CustomerDialogs state={dialog} onClose={() => setDialog(null)} onSaved={done} onDeleted={done} />
    </>
  );
}

function CustomerTable({
  customers,
  onAction,
}: {
  customers: Customer[];
  onAction: (state: CustomerDialogState) => void;
}) {
  const query = useListQuery(customers, { searchFields: (c) => [c.fullName, c.email, c.phone] });

  if (customers.length === 0) {
    return <EmptyState title="No customers yet">Customers appear here once they register or you create one.</EmptyState>;
  }

  const columns: Column<Customer>[] = [
    {
      header: "Name",
      cell: (c) => (
        <Link to={paths.customer(c.personId)} className="font-medium text-brand-dark hover:underline">
          {c.fullName}
        </Link>
      ),
    },
    { header: "Email", cell: (c) => c.email },
    { header: "Phone", cell: (c) => c.phone },
    {
      header: "Actions",
      className: "text-right",
      cell: (c) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => onAction({ kind: "edit", customer: c })}>
            Edit
          </Button>
          <Button variant="ghost" size="sm" className="text-danger" onClick={() => onAction({ kind: "delete", customer: c })}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <ListToolbar search={query.search} onSearch={query.setSearch} placeholder="Search name, email or phone" />
      {query.total === 0 ? (
        <EmptyState title="No matching customers">
          <Button variant="secondary" size="sm" onClick={query.clear}>
            Clear search
          </Button>
        </EmptyState>
      ) : (
        <>
          <DataTable rows={query.rows} columns={columns} rowKey={(c) => c.personId} />
          <Pagination page={query.page} pageCount={query.pageCount} total={query.total} onPage={query.setPage} />
        </>
      )}
    </>
  );
}
