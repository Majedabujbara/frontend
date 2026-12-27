import { useState, type ReactNode } from "react";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { FormDialog } from "@/components/ui/FormDialog";
import { fieldErrors } from "@/lib/errors";
import { useFormValues } from "@/lib/useFormValues";
import { useMutation } from "@/lib/useMutation";
import { validateFields } from "@/lib/validateFields";
import type { FormField } from "./resource";

/**
 * A create/edit form described by `fields`. Values are trimmed (except
 * passwords) before `onSubmit`.
 *
 * Validation messages appear under each field, not at the top:
 * - on submit, every field is checked against its constraints (required,
 *   lengths, pattern, number range); nothing is sent while any field is invalid,
 *   and the messages update as the user types;
 * - backend per-field errors (400/409) are shown under their field until that
 *   field is changed.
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
                                                                          submitDisabled = false, footerExtra,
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
  footerExtra?: ReactNode;
}) {
  const { values, bind } = useFormValues(initialValues);
  /** Values at the last submit attempt; null until the user first submits. */
  const [submittedValues, setSubmittedValues] = useState<V | null>(null);
  const save = useMutation(() => onSubmit(trimmed(values, fields)));

  const clientErrors = submittedValues ? validateFields(values, fields) : {};
  const serverErrors = fieldErrors(save.error);
  const errors: Record<string, string> = {};
  for (const { name } of fields) {
    const unchangedSinceSubmit = submittedValues != null && submittedValues[name] === values[name];
    const message = clientErrors[name] ?? (unchangedSinceSubmit ? serverErrors[name] : undefined);
    if (message) errors[name] = message;
  }

  function handleSubmit() {
    setSubmittedValues(values);
    if (Object.keys(validateFields(values, fields)).length > 0) return;
    save.run().then(onSaved, () => undefined);
  }

  return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-200">
        <div className="w-full max-w-lg rounded-2xl border border-(--line) bg-white shadow-xl transition-all duration-200">
          <FormDialog
              title={title}
              submitLabel={submitLabel}
              pending={save.pending}
              error={save.error}
              submitDisabled={submitDisabled} footerExtra={footerExtra}
              onClose={onClose}
              noValidate
              fieldNames={fields.map((f) => f.name)}
              onSubmit={handleSubmit}
          >
            {notice}
            {fields.map(({ name, type = "text", options = [], multiline, ...constraints }) =>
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
                ) : multiline ? (
                    <TextAreaField
                        key={name}
                        {...bind(name)}
                        label={constraints.label}
                        hint={constraints.hint}
                        placeholder={constraints.placeholder}
                        required={constraints.required}
                        maxLength={constraints.maxLength}
                        error={errors[name]}
                    />
                ) : (
                    <TextField key={name} type={type} {...bind(name)} {...constraints} error={errors[name]} disabled={constraints.disabled} />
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