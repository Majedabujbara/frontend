import { adminApi } from "@/api/admin";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

/** Soft delete; the backend also ends all of the employee's sessions. */
export function DeleteEmployeeDialog({
  employee,
  onDeleted,
  onClose,
}: {
  employee: { id: number; fullName: string };
  onDeleted: () => void;
  onClose: () => void;
}) {
  return (
    <ConfirmDialog
      title="Delete employee"
      confirmLabel="Delete employee"
      onClose={onClose}
      onConfirm={() => adminApi.employees.remove(employee.id).then(onDeleted)}
    >
      <p>
        Delete <strong>{employee.fullName}</strong>? They will be signed out and will no longer be able to sign in.
      </p>
    </ConfirmDialog>
  );
}
