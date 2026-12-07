import type { ReactNode } from "react";
import { SelectField, TextField } from "@/components/ui/Field";
import { FormDialog } from "@/components/ui/FormDialog";
import { fieldErrors } from "@/lib/errors";
import { useFormValues } from "@/lib/useFormValues";
import { useMutation } from "@/lib/useMutation";
import type { FormField } from "./resource";

/**
 * A create/edit form described by `fields`. Values are trimmed (except
 * passwords) before `onSubmit`; backend field errors appear under each field.
 */
export function ResourceFormDialog<V extends Record<string, string>, R>({
                                                                          title,
                                                                          submitLabel,
                                                                          fields,
                                                                          initialValues,
                                                                          onSubmit,
                                                                          onSaved,
                                                                          onClose,
                                                                          notice,
                                                                          submitDisabled = false,
                                                                        }: {
  title: string;
  submitLabel: string;
  fields: readonly FormField<V>[];
  initialValues: V;
  onSubmit: (values: V) => Promise<R>;
  onSaved: (result: R) => void;
  onClose: () => void;
  notice?: ReactNode;
  submitDisabled?: boolean;
}) {
  const { values, bind } = useFormValues(initialValues);
  const save = useMutation(() => onSubmit(trimmed(values, fields)));
  const errors = fieldErrors(save.error);

  return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-200">
        <div className="w-full max-w-lg rounded-2xl border border-(--line) bg-white shadow-xl transition-all duration-200">
          <FormDialog
              title={title}
              submitLabel={submitLabel}
              pending={save.pending}
              error={save.error}
              submitDisabled={submitDisabled}
              onClose={onClose}
              onSubmit={() => save.run().then(onSaved, () => undefined)}
          >
            {notice}
            {fields.map(({ name, type = "text", options = [], ...constraints }) =>
                type === "select" ? (
                    <SelectField
                        key={name}
                        {...bind(name)}
                        label={constraints.label}
                        hint={constraints.hint}
                        required={constraints.required}
                        error={errors[name]}
                    >
                      <option value="">Select…</option>
                      {options.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                      ))}
                    </SelectField>
                ) : (
                    <TextField key={name} type={type} {...bind(name)} {...constraints} error={errors[name]} />
                ),
            )}
          </FormDialog>
        </div>
      </div>
  );
}

function trimmed<V extends Record<string, string>>(values: V, fields: readonly FormField<V>[]): V {
  const result: Record<string, string> = { ...values };
  for (const field of fields) {
    if (field.type !== "password") result[field.name] = values[field.name]?.trim() ?? "";
  }
  return result as V;
}