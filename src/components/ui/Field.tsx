import {
    useId,
    useState,
    type ChangeEvent,
    type InputHTMLAttributes,
    type ReactNode,
    type SelectHTMLAttributes,
    type TextareaHTMLAttributes,
} from "react";

const controlClass =
    "w-full rounded-lg border border-line bg-field px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 aria-invalid:border-danger disabled:opacity-60";

interface FieldFrameProps {
    label: string;
    /** Format guidance shown under the control (mirrors backend rules in words). */
    hint?: string;
    /** Typically a backend validation message for this field. */
    error?: string;
    className?: string;
    "data-price"?: string;
}

function formatPriceInput(raw: string): string {
    let cleaned = raw.replace(/[eE+-]/g, "").replace(/[^0-9.]/g, "");

    const firstDotIndex = cleaned.indexOf(".");
    if (firstDotIndex !== -1) {
        const beforeDot = cleaned.slice(0, firstDotIndex);
        const afterDot = cleaned.slice(firstDotIndex + 1).replace(/\./g, "");
        cleaned = `${beforeDot.slice(0, 3)}.${afterDot.slice(0, 2)}`;
    } else {
        cleaned = cleaned.slice(0, 3);
    }

    return cleaned;
}

function FieldFrame({
                        id,
                        label,
                        hint,
                        error,
                        className = "",
                        children,
                    }: Omit<FieldFrameProps, "data-price"> & { id: string; children: ReactNode }) {
    return (
        <div className={`flex flex-col gap-1.5 ${className}`}>
            <label htmlFor={id} className="text-sm font-medium">
                {label}
            </label>
            {children}
            {error ? (
                <p id={`${id}-msg`} className="text-xs text-danger">
                    {error}
                </p>
            ) : (
                hint && (
                    <p id={`${id}-msg`} className="text-xs text-muted">
                        {hint}
                    </p>
                )
            )}
        </div>
    );
}

export function TextField({
                              label,
                              hint,
                              error,
                              className,
                              type = "text",
                              onChange,
                              "data-price": dataPrice,
                              passwordToggle = false,
                              ...inputProps
                          }: FieldFrameProps & InputHTMLAttributes<HTMLInputElement> & { passwordToggle?: boolean }) {
    const id = useId();
    const [showPassword, setShowPassword] = useState(false);
    const isPasswordField = type === "password" && passwordToggle;
    const isPriceField = dataPrice === "true";
    const effectiveType = isPriceField
        ? "text"
        : isPasswordField
            ? showPassword
                ? "text"
                : "password"
            : type;
    const effectiveMaxLength =
        inputProps.maxLength ??
        (isPriceField ? 6 : type === "tel" ? 10 : type === "number" ? 10 : undefined);

    function handleChange(event: ChangeEvent<HTMLInputElement>) {
        let nextValue = event.target.value;

        if (isPriceField) {
            nextValue = formatPriceInput(nextValue);
            event.target.value = nextValue;
        } else if (type === "tel") {
            nextValue = nextValue.replace(/\D/g, "").slice(0, effectiveMaxLength ?? 10);
            event.target.value = nextValue;
        } else if (type === "number") {
            let clean = nextValue.replace(/[eE-]/g, "");
            if (effectiveMaxLength && clean.length > effectiveMaxLength) {
                clean = clean.slice(0, effectiveMaxLength);
            }
            event.target.value = clean;
            nextValue = clean;
        } else if (effectiveMaxLength && nextValue.length > effectiveMaxLength) {
            nextValue = nextValue.slice(0, effectiveMaxLength);
            event.target.value = nextValue;
        }

        onChange?.(event);
    }

    return (
        <FieldFrame id={id} label={label} hint={hint} error={error} className={className}>
            <div className={isPasswordField ? "relative flex items-center" : undefined}>
                <input
                    id={id}
                    type={effectiveType}
                    inputMode={isPriceField ? "decimal" : inputProps.inputMode}
                    maxLength={effectiveMaxLength}
                    onChange={handleChange}
                    data-price={dataPrice}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error || hint ? `${id}-msg` : undefined}
                    className={`${controlClass} ${isPasswordField ? "pr-14" : ""}`}
                    {...inputProps}
                />
                {isPasswordField && (
                    <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 text-xs font-medium text-muted hover:text-ink"
                    >
                        {showPassword ? "Hide" : "Show"}
                    </button>
                )}
            </div>
        </FieldFrame>
    );
}

export function TextAreaField({
                                  label,
                                  hint,
                                  error,
                                  className,
                                  rows = 3,
                                  ...textareaProps
                              }: Omit<FieldFrameProps, "data-price"> & TextareaHTMLAttributes<HTMLTextAreaElement>) {
    const id = useId();
    return (
        <FieldFrame id={id} label={label} hint={hint} error={error} className={className}>
            <textarea
                id={id}
                rows={rows}
                aria-invalid={error ? true : undefined}
                aria-describedby={error || hint ? `${id}-msg` : undefined}
                className={`${controlClass} resize-y`}
                {...textareaProps}
            />
        </FieldFrame>
    );
}

export function SelectField({
                                label,
                                hint,
                                error,
                                className,
                                children,
                                ...selectProps
                            }: Omit<FieldFrameProps, "data-price"> & SelectHTMLAttributes<HTMLSelectElement>) {
    const id = useId();
    return (
        <FieldFrame id={id} label={label} hint={hint} error={error} className={className}>
            <select
                id={id}
                aria-invalid={error ? true : undefined}
                aria-describedby={error || hint ? `${id}-msg` : undefined}
                className={controlClass}
                {...selectProps}
            >
                {children}
            </select>
        </FieldFrame>
    );
}