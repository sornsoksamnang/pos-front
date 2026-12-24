import { useId } from "react";
import { t } from "@/lib/i18n";
import { cx } from "./cx";

interface ChoiceProps<T extends string> {
  /** Read out by screen readers. */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Pick one of a few options, all in view: cash, card or QR. */
export function Choice<T extends string>({ label, options, value, onChange }: ChoiceProps<T>) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={t(label)} className="flex gap-1 rounded-xl bg-page p-1">
      {options.map((option) => (
        <label
          key={option.value}
          className={cx(
            "flex-1 cursor-pointer rounded-[10px] py-2 text-center text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-brand",
            value === option.value ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink",
          )}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="sr-only"
          />
          {t(option.label)}
        </label>
      ))}
    </div>
  );
}
