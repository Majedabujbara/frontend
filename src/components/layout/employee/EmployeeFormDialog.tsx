import { adminApi, type Employee } from "@/api/admin";
import { cafeteriasApi } from "@/api/cafeterias";
import { Alert } from "@/components/ui/Alert";
import { SelectField, TextField } from "@/components/ui/Field";
import { FormDialog } from "@/components/ui/FormDialog";
import { Spinner } from "@/components/ui/Spinner";
import { fieldErrors } from "@/lib/errors";
import { useAsync } from "@/lib/useAsync";
import { useFormValues } from "@/lib/useFormValues";
import { useMutation } from "@/lib/useMutation";

/**
 * Create: POST /api/admin/employees — name, @emp.com email, phone, password and a
 *         cafeteria (required by the backend).
 * Edit:   PUT /api/admin/employees/{id} — name, email, phone only. The password
 *         cannot be changed by an admin, and the cafeteria has its own endpoint
 *         (see AssignCafeteriaDialog).
 */
export function EmployeeFormDialog({
  employee,
  fixedCafeteria,
  onSaved,
  onClose,
}: {
  employee?: Employee;
  /** Create directly inside this cafeteria (from the cafeteria page). */
  fixedCafeteria?: { cafeteriaId: number; name: string };
  onSaved: (saved: Employee) => void;
  onClose: () => void;
}) {
  const isEdit = employee !== undefined;
  const needsCafeteriaChoice = !isEdit && !fixedCafeteria;

  const { values, bind } = useFormValues({
    fullName: employee?.fullName ?? "",
    email: employee?.email ?? "",
    phone: employee?.phone ?? "",
    password: "",
    cafeteriaId: fixedCafeteria ? String(fixedCafeteria.cafeteriaId) : "",
  });

  const cafeterias = useAsync(
    (signal) => (needsCafeteriaChoice ? cafeteriasApi.list(signal) : Promise.resolve([])),
    [needsCafeteriaChoice],
  );
  const noCafeterias = needsCafeteriaChoice && cafeterias.status === "success" && cafeterias.data.length === 0;

  const save = useMutation(() => {
    const identity = { fullName: values.fullName.trim(), email: values.email.trim(), phone: values.phone.trim() };
    return isEdit
      ? adminApi.employees.update(employee.id, identity)
      : adminApi.employees.create({ ...identity, password: values.password, cafeteriaId: Number(values.cafeteriaId) });
  });
  const errors = fieldErrors(save.error);

  return (
    <FormDialog
      title={isEdit ? "Edit employee" : fixedCafeteria ? `New employee at ${fixedCafeteria.name}` : "New employee"}
      submitLabel={isEdit ? "Save changes" : "Create employee"}
      pending={save.pending}
      error={save.error}
      submitDisabled={noCafeterias || (needsCafeteriaChoice && cafeterias.status !== "success")}
      onClose={onClose}
      onSubmit={() => save.run().then(onSaved, () => undefined)}
    >
      <TextField label="Full name" {...bind("fullName")} required minLength={3} maxLength={75} error={errors.fullName} />
      <TextField
        label="Email"
        type="email"
        {...bind("email")}
        required
        hint="Employee emails must end with @emp.com."
        error={errors.email}
      />
      <TextField
        label="Phone"
        type="tel"
        {...bind("phone")}
        required
        placeholder="07XXXXXXXX"
        hint="10 digits starting with 077, 078 or 079."
        error={errors.phone}
      />
      {!isEdit && (
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          {...bind("password")}
          required
          minLength={8}
          hint="At least 8 characters. Share it with the employee; it can only be changed by them."
          error={errors.password}
        />
      )}
      {needsCafeteriaChoice &&
        (cafeterias.status === "loading" ? (
          <Spinner label="Loading cafeterias" />
        ) : cafeterias.status === "error" ? (
          <Alert>Could not load cafeterias, which are required to create an employee.</Alert>
        ) : noCafeterias ? (
          <Alert tone="info">Every employee must belong to a cafeteria. Create a cafeteria first.</Alert>
        ) : (
          <SelectField label="Cafeteria" {...bind("cafeteriaId")} required error={errors.cafeteriaId}>
            <option value="">Select a cafeteria</option>
            {cafeterias.data.map((c) => (
              <option key={c.cafeteriaId} value={c.cafeteriaId}>
                {c.name}
              </option>
            ))}
          </SelectField>
        ))}
    </FormDialog>
  );
}
