import { adminApi, type Customer } from "@/api/admin";
import { TextField } from "@/components/ui/Field";
import { FormDialog } from "@/components/ui/FormDialog";
import { fieldErrors } from "@/lib/errors";
import { useFormValues } from "@/lib/useFormValues";
import { useMutation } from "@/lib/useMutation";

/**
 * Create: POST /api/admin/customers (with password).
 * Edit:   PUT /api/admin/customers/{id} — name, email, phone; no password change.
 */
export function CustomerFormDialog({
  customer,
  onSaved,
  onClose,
}: {
  customer?: Customer;
  onSaved: (saved: Customer) => void;
  onClose: () => void;
}) {
  const isEdit = customer !== undefined;
  const { values, bind } = useFormValues({
    fullName: customer?.fullName ?? "",
    email: customer?.email ?? "",
    phone: customer?.phone ?? "",
    password: "",
  });

  const save = useMutation(() => {
    const identity = { fullName: values.fullName.trim(), email: values.email.trim(), phone: values.phone.trim() };
    return isEdit
      ? adminApi.customers.update(customer.personId, identity)
      : adminApi.customers.create({ ...identity, password: values.password });
  });
  const errors = fieldErrors(save.error);

  return (
    <FormDialog
      title={isEdit ? "Edit customer" : "New customer"}
      submitLabel={isEdit ? "Save changes" : "Create customer"}
      pending={save.pending}
      error={save.error}
      onClose={onClose}
      onSubmit={() => save.run().then(onSaved, () => undefined)}
    >
      <TextField
        label="Full name"
        {...bind("fullName")}
        required
        minLength={5}
        maxLength={75}
        hint="First and last name, letters only."
        error={errors.fullName}
      />
      <TextField
        label="Email"
        type="email"
        {...bind("email")}
        required
        maxLength={150}
        hint="Cannot end with @emp.com or @admin.com."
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
          hint="At least 8 characters with an uppercase letter, a digit and a special character."
          error={errors.password}
        />
      )}
    </FormDialog>
  );
}
