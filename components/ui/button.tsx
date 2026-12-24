import Link from "next/link";
import { cx } from "./cx";
import { Spinner } from "./spinner";
import { translate } from "./translate";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-brand text-white shadow-card hover:bg-brand-strong",
  secondary: "bg-surface text-ink border border-line-strong shadow-card hover:bg-page",
  ghost: "text-ink-soft hover:bg-page hover:text-ink",
  danger: "bg-surface text-stop border border-stop/30 hover:bg-stop-soft",
};

type ButtonSize = "sm" | "md";

const shape =
  "inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold whitespace-nowrap transition-colors";

const sizes: Record<ButtonSize, string> = { sm: "h-8 px-3 text-sm", md: "h-10 px-4" };

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  busy?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  busy,
  disabled,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cx(
        shape,
        sizes[size],
        variants[variant],
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...rest}
    >
      {busy ? <Spinner /> : null}
      {translate(children)}
    </button>
  );
}

interface ButtonLinkProps extends React.ComponentProps<typeof Link> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

/** Looks like a Button, but goes to another page. */
export function ButtonLink({ variant = "secondary", size = "md", className, ...rest }: ButtonLinkProps) {
  return <Link className={cx(shape, sizes[size], variants[variant], className)} {...rest} />;
}
