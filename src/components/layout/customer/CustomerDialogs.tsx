import type { Customer } from "@/api/admin";
import { CustomerFormDialog } from "./CustomerFormDialog";
import { DeleteCustomerDialog } from "./DeleteCustomerDialog";

export type CustomerDialogState =
  | { kind: "create" }
  | { kind: "edit"; customer: Customer }
  | { kind: "delete"; customer: Customer };

/** The customer actions shared by the list and detail views. */
export function CustomerDialogs({
  state,
  onClose,
  onSaved,
  onDeleted,
}: {
  state: CustomerDialogState | null;
  onClose: () => void;
  onSaved: (message: string) => void;
  onDeleted: (message: string) => void;
}) {
  switch (state?.kind) {
    case undefined:
      return null;
    case "create":
      return <CustomerFormDialog onClose={onClose} onSaved={(c) => onSaved(`Created ${c.fullName}.`)} />;
    case "edit":
      return (
        <CustomerFormDialog customer={state.customer} onClose={onClose} onSaved={(c) => onSaved(`Saved ${c.fullName}.`)} />
      );
    case "delete":
      return (
        <DeleteCustomerDialog
          customer={state.customer}
          onClose={onClose}
          onDeleted={() => onDeleted(`Deleted ${state.customer.fullName}.`)}
        />
      );
  }
}
