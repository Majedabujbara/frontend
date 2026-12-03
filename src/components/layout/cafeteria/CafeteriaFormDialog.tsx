import { cafeteriasApi, type Cafeteria, type CafeteriaRequest } from "@/api/cafeterias";
import { TextField } from "@/components/ui/Field";
import { FormDialog } from "@/components/ui/FormDialog";
import { fieldErrors } from "@/lib/errors";
import { useFormValues } from "@/lib/useFormValues";
import { useMutation } from "@/lib/useMutation";

/** Create (no `cafeteria`) or edit. Both use CafeteriaRequest { name, phone }. */
export function CafeteriaFormDialog({
  cafeteria,
  onSaved,
  onClose,
}: {
  cafeteria?: { cafeteriaId: number; name: string; phone: string };
  onSaved: (saved: Cafeteria) => void;
  onClose: () => void;
}) {
  const { values, bind } = useFormValues({ name: cafeteria?.name ?? "", phone: cafeteria?.phone ?? "" });
  const save = useMutation((body: CafeteriaRequest) =>
    cafeteria ? cafeteriasApi.update(cafeteria.cafeteriaId, body) : cafeteriasApi.create(body),
  );
  const errors = fieldErrors(save.error);

  return (
    <FormDialog
      title={cafeteria ? "Edit cafeteria" : "New cafeteria"}
      submitLabel={cafeteria ? "Save changes" : "Create cafeteria"}
      pending={save.pending}
      error={save.error}
      onClose={onClose}
      onSubmit={() =>
        save
          .run({ name: values.name.trim(), phone: values.phone.trim() })
          .then(onSaved, () => undefined)
      }
    >
      <TextField
        label="Name"
        {...bind("name")}
        required
        minLength={2}
        maxLength={100}
        hint="Letters only, single spaces between words. Must be unique."
        error={errors.name}
      />
      <TextField
        label="Phone"
        type="tel"
        {...bind("phone")}
        required
        placeholder="07XXXXXXXX"
        hint="10 digits starting with 077, 078 or 079. Must be unique."
        error={errors.phone}
      />
    </FormDialog>
  );
}
