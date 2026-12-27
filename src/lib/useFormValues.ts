import { useState, type ChangeEvent } from "react";

type FieldElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Controlled form values with a change-handler factory: `<input {...bind("name")} />`. */
export function useFormValues<T extends Record<string, string>>(initial: T) {
  const [values, setValues] = useState<T>(initial);

  function bind<K extends keyof T & string>(field: K) {
    return {
      name: field,
      value: values[field],
      onChange: (event: ChangeEvent<FieldElement>) =>
          setValues((current) => ({ ...current, [field]: event.target.value })),
    };
  }

  return { values, bind, setValues };
}