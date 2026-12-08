import type { FormField } from "@/components/layout/resource";

/**
 * Client-side check of a ResourceFormDialog's values against its field
 * constraints (required, lengths, pattern, number range). Returns one message
 * per invalid field, keyed by field name, so it can be shown under that field.
 * Values are checked trimmed (except passwords), the same way they are submitted.
 */
export function validateFields<V extends Record<string, string>>(
    values: V,
    fields: readonly FormField<V>[],
): Record<string, string> {
    const errors: Record<string, string> = {};

    for (const field of fields) {
        const raw = values[field.name] ?? "";
        const value = field.type === "password" ? raw : raw.trim();
        const message = checkField(field, value);
        if (message) errors[field.name] = message;
    }

    return errors;
}

function checkField<V extends Record<string, string>>(field: FormField<V>, value: string): string | null {
    const { label } = field;

    if (value === "") {
        if (!field.required) return null;
        return field.type === "select" ? `Please choose a ${label.toLowerCase()}.` : `${label} is required.`;
    }

    const unit = field.type === "tel" ? "digits" : "characters";
    const lengthOff =
        (field.minLength != null && value.length < field.minLength) ||
        (field.maxLength != null && value.length > field.maxLength);
    if (lengthOff && field.minLength != null && field.minLength === field.maxLength) {
        return `${label} must be exactly ${field.minLength} ${unit}.`;
    }
    if (field.minLength != null && value.length < field.minLength) {
        return `${label} must be at least ${field.minLength} ${unit}.`;
    }
    if (field.maxLength != null && value.length > field.maxLength) {
        return `${label} must be at most ${field.maxLength} ${unit}.`;
    }

    if (field.type === "number" || field["data-price"] === "true") {
        const number = Number(value);
        if (Number.isNaN(number)) return `${label} must be a number.`;
        if (field.min != null && number < field.min) return `${label} must be at least ${field.min}.`;
        if (field.max != null && number > field.max) return `${label} must be at most ${field.max}.`;
    }

    if (field.pattern && !matchesWhole(field.pattern, value)) {
        return field.title ?? `${label} has an invalid format.`;
    }

    return null;
}

/** Same semantics as the HTML `pattern` attribute: the whole value must match. */
function matchesWhole(pattern: string, value: string): boolean {
    try {
        return new RegExp(`^(?:${pattern})$`, "v").test(value);
    } catch {
        return new RegExp(`^(?:${pattern})$`, "u").test(value);
    }
}
