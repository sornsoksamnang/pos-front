import Link from "next/link";
import { cx } from "./cx";

/** A link inside or after text, in the brand colour. */
export function TextLink({ className, ...rest }: React.ComponentProps<typeof Link>) {
  return <Link className={cx("font-semibold text-brand-strong hover:underline", className)} {...rest} />;
}
