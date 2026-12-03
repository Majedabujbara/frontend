import { adminApi, type Employee } from "@/api/admin";
import { cafeteriasApi } from "@/api/cafeterias";
import { Alert } from "@/components/ui/Alert";
import { SelectField } from "@/components/ui/Field";
import { FormDialog } from "@/components/ui/FormDialog";
import { Spinner } from "@/components/ui/Spinner";
import { fieldErrors } from "@/lib/errors";
import { useAsync } from "@/lib/useAsync";
import { useFormValues } from "@/lib/useFormValues";
import { useMutation } from "@/lib/useMutation";

/**
 * PUT /api/admin/employees/{id}/cafeteria. The backend rejects (409) assigning
 * the cafeteria the employee already belongs to, so that option is disabled.
 */
export function AssignCafeteriaDialog({
  employee,
  onSaved,
  onClose,
}: {
  employee: Employee;
  onSaved: (saved: Employee) => void;
  onClose: () => void;
}) {
  const cafeterias = useAsync((signal) => cafeteriasApi.list(signal), []);
  const { values, bind } = useFormValues({ cafeteriaId: "" });
  const save = useMutation(() => adminApi.employees.assignCafeteria(employee.id, Number(values.cafeteriaId)));
  const alternatives = cafeterias.status === "success"
    ? cafeterias.data.filter((c) => c.cafeteriaId !== employee.cafeteriaId)
    : [];

  return (
    <FormDialog
      title={`Change cafeteria for ${employee.fullName}`}
      submitLabel="Move employee"
      pending={save.pending}
      error={save.error}
      submitDisabled={values.cafeteriaId === ""}
      onClose={onClose}
      onSubmit={() => save.run().then(onSaved, () => undefined)}
    >
      <p className="text-sm text-muted">
        Currently assigned to: <strong className="text-ink">{employee.cafeteriaName ?? "no cafeteria"}</strong>
      </p>
      {cafeterias.status === "loading" && <Spinner label="Loading cafeterias" />}
      {cafeterias.status === "error" && <Alert>Could not load cafeterias.</Alert>}
      {cafeterias.status === "success" &&
        (alternatives.length === 0 ? (
          <Alert tone="info">There is no other cafeteria to move this employee to.</Alert>
        ) : (
          <SelectField label="New cafeteria" {...bind("cafeteriaId")} required error={fieldErrors(save.error).cafeteriaId}>
            <option value="">Select a cafeteria</option>
            {alternatives.map((c) => (
              <option key={c.cafeteriaId} value={c.cafeteriaId}>
                {c.name}
              </option>
            ))}
          </SelectField>
        ))}
    </FormDialog>
  );
}
