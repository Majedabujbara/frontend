/**
 * Shared vocabulary for the resource pages (ResourcePage, ResourceTable,
 * ResourceFormDialog, ResourceDetailsDialog). Pages describe their entity with
 * these types; the components render it.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { ApiError } from "@/api/http";
import type { AsyncState } from "@/lib/useAsync";

export type { Column } from "@/components/ui/DataTable";

export type Tone = "primary" | "secondary" | "danger";

/** A button in a page header or a details dialog. */
export interface Action {
  label: string;
  onClick: () => void;
  tone?: Tone;
}

/** A per-row button in a ResourceTable. */
export interface RowAction<T> {
  label: string;
  onClick: (row: T) => void;
  tone?: "danger";
}

/** A dropdown filter. Its value is stored in the URL under `name`. */
export interface FilterConfig<T> {
  name: string;
  label: string;
  allLabel: string;
  options: readonly { value: string; label: string }[];
  matches: (row: T, value: string) => boolean;
}

/** One field of a ResourceFormDialog. Constraints mirror the backend DTO annotations. */
export interface FormField<V> {
  name: keyof V & string;
  label: string;
  type?: "text" | "email" | "tel" | "password" | "number" | "select";
  /** For text fields: render a multi-line textarea instead of an input. */
  multiline?: boolean;
  /** For type "select". */
  options?: readonly { value: string; label: string }[];
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  /** For type "number". */
  min?: number;
  max?: number;
  step?: number;
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  "data-price"?: string;
  placeholder?: string;
  hint?: string;
  autoComplete?: string;
  /** HTML pattern (whole value must match). Mirror the backend @Pattern regex. */
  pattern?: string;
  /** Message the browser shows when `pattern` does not match. */
  title?: string;
  /** When true, the field is displayed but not editable (read-only). */
  disabled?: boolean;
}

export interface DetailItem {
  label: string;
  value: ReactNode;
}

/**
 * The record a details dialog shows, taken from an already-loaded list
 * (customers and employees: the list holds every field the backend returns).
 */
export function pickFromList<T>(
    list: AsyncState<T[]>,
    matches: (row: T) => boolean,
): AsyncState<T> {
  if (list.status !== "success") return list;
  const found = list.data.find(matches);
  return found
      ? { status: "success", data: found }
      : { status: "error", error: new ApiError(404, "This record does not exist or was deleted.") };
}