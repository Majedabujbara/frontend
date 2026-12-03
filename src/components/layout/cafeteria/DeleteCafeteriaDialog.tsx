import { cafeteriasApi } from "@/api/cafeterias";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Spinner } from "@/components/ui/Spinner";
import { useAsync } from "@/lib/useAsync";

/**
 * Deleting a cafeteria also soft-deletes every employee assigned to it and ends
 * their sessions (CafeteriaService.deleteCafeteria). The detail is loaded so the
 * admin sees exactly how many accounts are affected.
 */
export function DeleteCafeteriaDialog({
  cafeteria,
  onDeleted,
  onClose,
}: {
  cafeteria: { cafeteriaId: number; name: string };
  onDeleted: () => void;
  onClose: () => void;
}) {
  const detail = useAsync((signal) => cafeteriasApi.get(cafeteria.cafeteriaId, signal), [cafeteria.cafeteriaId]);

  return (
    <ConfirmDialog
      title="Delete cafeteria"
      confirmLabel="Delete cafeteria"
      onClose={onClose}
      onConfirm={() => cafeteriasApi.remove(cafeteria.cafeteriaId).then(onDeleted)}
    >
      <p>
        Delete <strong>{cafeteria.name}</strong>?
      </p>
      {detail.status === "loading" && <Spinner label="Checking assigned employees" />}
      {detail.status === "success" &&
        (detail.data.employees.length > 0 ? (
          <p className="text-danger">
            {detail.data.employees.length === 1
              ? "1 employee is assigned to it. Their account will also be deleted and signed out."
              : `${detail.data.employees.length} employees are assigned to it. Their accounts will also be deleted and signed out.`}
          </p>
        ) : (
          <p className="text-muted">No employees are assigned to it.</p>
        ))}
      {detail.status === "error" && (
        <p className="text-danger">Any employees assigned to it will also be deleted and signed out.</p>
      )}
    </ConfirmDialog>
  );
}
