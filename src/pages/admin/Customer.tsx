/**
 * Customer accounts (ADMIN only — /api/admin/customers).
 * The backend stores nothing about a customer beyond the account itself.
 */
import { useState } from "react";
import { adminApi, type Customer } from "@/api/admin";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { ResourceDetailsDialog } from "@/components/layout/ResourceDetailsDialog";
import { ResourcePage } from "@/components/layout/ResourcePage";
import { pickFromList, type Column } from "@/components/layout/resource";
import { useAsync } from "@/lib/useAsync";
import { useViewParam } from "@/lib/useViewParam";

type DialogState = { kind: "delete"; customer: Customer };

const columns: Column<Customer>[] = [
  { header: "Name", cell: (c) => c.fullName, className: "font-medium" },
  { header: "Email", cell: (c) => c.email },
  { header: "Phone", cell: (c) => c.phone },
];

export function CustomerPage() {
  const toast = useToast();
  const view = useViewParam();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const customers = useAsync((signal) => adminApi.customers.list(signal), []);
  const viewed = view.viewId ? pickFromList(customers, (c) => String(c.personId) === view.viewId) : null;

  function done(message: string) {
    toast.success(message);
    setDialog(null);
    customers.reload();
  }

  const remove = (customer: Customer) => setDialog({ kind: "delete", customer });

  return (
    <ResourcePage
      title="Customers"
      description="Customer accounts."
      list={customers}
      onRetry={customers.reload}
      table={{
        columns,
        rowId: (c) => c.personId,
        searchFields: (c) => [c.fullName, c.email, c.phone],
        searchPlaceholder: "Search name, email or phone",
        empty: { title: "No customers yet", hint: "Customers appear here once they register." },
        rowActions: [
          { label: "View", onClick: (c) => view.open(c.personId) },
          { label: "Delete", onClick: remove, tone: "danger" },
        ],
      }}
    >
      {viewed && (
        <ResourceDetailsDialog
          title="Customer"
          record={viewed}
          recordId={(c) => c.personId}
          onClose={view.close}
          items={(c) => [
            { label: "Name", value: c.fullName },
            { label: "Email", value: c.email },
            { label: "Phone", value: c.phone },
          ]}
          actions={(c) => [
            { label: "Delete", onClick: () => remove(c), tone: "danger" },
          ]}
        />
      )}

      {dialog?.kind === "delete" && (
        <ConfirmDialog
          title="Delete customer"
          confirmLabel="Delete customer"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await adminApi.customers.remove(dialog.customer.personId);
            view.close();
            done(`Deleted ${dialog.customer.fullName}.`);
          }}
        >
          <p>
            Delete <strong>{dialog.customer.fullName}</strong>? They will be signed out and will no longer be able to
            sign in.
          </p>
        </ConfirmDialog>
      )}
    </ResourcePage>
  );
}
