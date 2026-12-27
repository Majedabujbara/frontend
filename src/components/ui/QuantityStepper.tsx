import { Button } from "./Button";

/**
 * − value + control. "+" is disabled at `max` (e.g. the available stock),
 * "−" at `min`. Two `Button`s, so it inherits the theme.
 */
export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  label = "Quantity",
  disabled = false,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  /** Undefined means no upper limit. */
  max?: number;
  /** Names the control for screen readers, e.g. the item name. */
  label?: string;
  disabled?: boolean;
}) {
  const atMax = max != null && value >= max;
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-2">
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label={`Decrease ${label.toLowerCase()}`}
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
      >
        −
      </Button>
      <span aria-live="polite" className="min-w-6 text-center text-sm font-semibold tabular-nums">
        {value}
      </span>
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label={`Increase ${label.toLowerCase()}`}
        disabled={disabled || atMax}
        onClick={() => onChange(value + 1)}
      >
        +
      </Button>
    </div>
  );
}
