import type { Employee } from "@/api/admin";
import { AssignCafeteriaDialog } from "./AssignCafeteriaDialog";
import { DeleteEmployeeDialog } from "./DeleteEmployeeDialog";
import { EmployeeFormDialog } from "./EmployeeFormDialog";

export type EmployeeDialogState =
  | { kind: "create" }
  | { kind: "edit"; employee: Employee }
  | { kind: "assign"; employee: Employee }
  | { kind: "delete"; employee: Employee };

/** The employee actions shared by the list and detail views. */
export function EmployeeDialogs({
  state,
  onClose,
  onSaved,
  onDeleted,
}: {
  state: EmployeeDialogState | null;
  onClose: () => void;
  onSaved: (message: string) => void;
  onDeleted: (message: string) => void;
}) {
  switch (state?.kind) {
    case undefined:
      return null;
    case "create":
      return <EmployeeFormDialog onClose={onClose} onSaved={(e) => onSaved(`Created ${e.fullName}.`)} />;
    case "edit":
      return (
        <EmployeeFormDialog employee={state.employee} onClose={onClose} onSaved={(e) => onSaved(`Saved ${e.fullName}.`)} />
      );
    case "assign":
      return (
        <AssignCafeteriaDialog
          employee={state.employee}
          onClose={onClose}
          onSaved={(e) => onSaved(`Moved ${e.fullName} to ${e.cafeteriaName ?? "the new cafeteria"}.`)}
        />
      );
    case "delete":
      return (
        <DeleteEmployeeDialog
          employee={state.employee}
          onClose={onClose}
          onDeleted={() => onDeleted(`Deleted ${state.employee.fullName}.`)}
        />
      );
  }
}
