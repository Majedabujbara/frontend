import { adminApi } from "@/api/admin";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

/** Soft delete; the backend also ends all of the customer's sessions. */
export function DeleteCustomerDialog({
  customer,
  onDeleted,
  onClose,
}: {
  customer: { personId: number; fullName: string };
  onDeleted: () => void;
  onClose: () => void;
}) {
  return (
    <ConfirmDialog
      title="Delete customer"
      confirmLabel="Delete customer"
      onClose={onClose}
      onConfirm={() => adminApi.customers.remove(customer.personId).then(onDeleted)}
    >
      <p>
        Delete <strong>{customer.fullName}</strong>? They will be signed out and will no longer be able to sign in.
      </p>
    </ConfirmDialog>
  );
}
