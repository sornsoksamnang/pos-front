import { SearchIcon } from "@/components/icons";
import { t } from "@/lib/i18n";
import { cx } from "./cx";
import { Input } from "./field";

interface SearchFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> {
  /** Read out by screen readers; the placeholder is what people see. */
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** A search box with its magnifying glass. `className` places it on the page. */
export function SearchField({ label, value, onChange, placeholder, className, ...rest }: SearchFieldProps) {
  return (
    <label className={cx("relative block", className)}>
      <span className="sr-only">{t(label)}</span>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted" />
      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder && t(placeholder)}
        className="pl-10"
        {...rest}
      />
    </label>
  );
}
