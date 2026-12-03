import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";

const controlClass =
  "w-full rounded-lg border border-line bg-field px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 aria-invalid:border-danger disabled:opacity-60";

interface FieldFrameProps {
  label: string;
  /** Format guidance shown under the control (mirrors backend rules in words). */
  hint?: string;
  /** Typically a backend validation message for this field. */
  error?: string;
  className?: string;
}

function FieldFrame({
  id,
  label,
  hint,
  error,
  className = "",
  children,
}: FieldFrameProps & { id: string; children: ReactNode }) {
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
  ...inputProps
}: FieldFrameProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} className={className}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-msg` : undefined}
        className={controlClass}
        {...inputProps}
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
}: FieldFrameProps & SelectHTMLAttributes<HTMLSelectElement>) {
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
