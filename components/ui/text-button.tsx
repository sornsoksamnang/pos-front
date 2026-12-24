import { cx } from "./cx";
import { translate } from "./translate";

interface TextButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** `muted` for the way out: skip, undo. */
  tone?: "go" | "muted";
}

/** A quiet action that reads as text: "Add a discount", "Skip". */
export function TextButton({ tone = "go", className, children, ...rest }: TextButtonProps) {
  return (
    <button
      type="button"
      className={cx(
        "text-sm font-semibold disabled:text-muted disabled:no-underline disabled:opacity-60",
        tone === "go" ? "text-brand-strong hover:underline" : "text-muted hover:text-ink",
        className,
      )}
      {...rest}
    >
      {translate(children)}
    </button>
  );
}
