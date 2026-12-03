/**
 * Customer accounts (ADMIN only — /api/admin/customers).
 * The backend stores nothing about a customer beyond the account itself.
 */
import { useState } from "react";
import { adminApi, type Customer } from "@/api/admin";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { ResourceDetailsDialog } from "@/components/layout/ResourceDetailsDialog";
import { ResourceFormDialog } from "@/components/layout/ResourceFormDialog";
import { ResourcePage } from "@/components/layout/ResourcePage";
import { pickFromList, type Column, type FormField } from "@/components/layout/resource";
import { useAsync } from "@/lib/useAsync";
import { useViewParam } from "@/lib/useViewParam";

type CustomerForm = { fullName: string; email: string; phone: string; password: string };

type DialogState =
  | { kind: "create" }
  | { kind: "edit"; customer: Customer }
  | { kind: "delete"; customer: Customer };

const columns: Column<Customer>[] = [
  { header: "Name", cell: (c) => c.fullName, className: "font-medium" },
  { header: "Email", cell: (c) => c.email },
  { header: "Phone", cell: (c) => c.phone },
];

// CreateCustomerRequest / UpdateCustomerRequest
const identityFields: FormField<CustomerForm>[] = [
  { name: "fullName", label: "Full name", required: true, minLength: 5, maxLength: 75, hint: "First and last name, letters only." },
  { name: "email", label: "Email", type: "email", required: true, maxLength: 150, hint: "Cannot end with @emp.com or @admin.com." },
  { name: "phone", label: "Phone", type: "tel", required: true, placeholder: "07XXXXXXXX", hint: "10 digits starting with 077, 078 or 079." },
];
const passwordField: FormField<CustomerForm> = {
  name: "password",
  label: "Password",
  type: "password",
  autoComplete: "new-password",
  required: true,
  minLength: 8,
  hint: "At least 8 characters with an uppercase letter, a digit and a special character.",
};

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

  const edit = (customer: Customer) => setDialog({ kind: "edit", customer });
  const remove = (customer: Customer) => setDialog({ kind: "delete", customer });

  return (
    <ResourcePage
      title="Customers"
      description="Customer accounts, whether self-registered or created by an administrator."
      primaryAction={{ label: "New customer", onClick: () => setDialog({ kind: "create" }) }}
      list={customers}
      onRetry={customers.reload}
      table={{
        columns,
        rowKey: (c) => c.personId,
        searchFields: (c) => [c.fullName, c.email, c.phone],
        searchPlaceholder: "Search name, email or phone",
        empty: { title: "No customers yet", hint: "Customers appear here once they register or you create one." },
        rowActions: [
          { label: "View", onClick: (c) => view.open(c.personId) },
          { label: "Edit", onClick: edit },
          { label: "Delete", onClick: remove, tone: "danger" },
        ],
      }}
    >
      {viewed && (
        <ResourceDetailsDialog
          title="Customer"
          record={viewed}
          onClose={view.close}
          items={(c) => [
            { label: "Name", value: c.fullName },
            { label: "Email", value: c.email },
            { label: "Phone", value: c.phone },
            { label: "Customer ID", value: c.personId },
          ]}
          actions={(c) => [
            { label: "Edit", onClick: () => edit(c) },
            { label: "Delete", onClick: () => remove(c), tone: "danger" },
          ]}
        />
      )}

      {dialog?.kind === "create" && (
        <ResourceFormDialog
          title="New customer"
          submitLabel="Create customer"
          fields={[...identityFields, passwordField]}
          initialValues={{ fullName: "", email: "", phone: "", password: "" }}
          onSubmit={(values) => adminApi.customers.create(values)}
          onSaved={(c) => done(`Created ${c.fullName}.`)}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === "edit" && (
        <ResourceFormDialog
          title="Edit customer"
          submitLabel="Save changes"
          fields={identityFields}
          initialValues={{ fullName: dialog.customer.fullName, email: dialog.customer.email, phone: dialog.customer.phone, password: "" }}
          onSubmit={({ fullName, email, phone }) => adminApi.customers.update(dialog.customer.personId, { fullName, email, phone })}
          onSaved={(c) => done(`Saved ${c.fullName}.`)}
          onClose={() => setDialog(null)}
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
