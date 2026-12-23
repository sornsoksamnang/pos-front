import { cx } from "./cx";

interface QuantityStepperProps {
  /** What is being counted, for screen readers. */
  name: string;
  value: number;
  max: number;
  /** Shown on the + button once max is reached. */
  maxHint: string;
  size?: "sm" | "md";
  onChange: (value: number) => void;
}

/** − 2 +, for lines in a cart or ticket. Going below 1 asks for 0, which removes the line. */
export function QuantityStepper({ name, value, max, maxHint, size = "md", onChange }: QuantityStepperProps) {
  const atMax = value >= max;
  const button = cx(
    "grid place-items-center rounded-full text-lg hover:bg-line disabled:opacity-30",
    size === "sm" ? "size-8" : "size-9",
  );
  return (
    <div className="flex items-center rounded-full bg-page">
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        aria-label={value === 1 ? `Remove ${name}` : `One less ${name}`}
        className={button}
      >
        −
      </button>
      <span className="w-6 text-center text-sm font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={atMax}
        aria-label={`One more ${name}`}
        title={atMax ? maxHint : undefined}
        className={button}
      >
        +
      </button>
    </div>
  );
}
