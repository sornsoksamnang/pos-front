import { cx } from "./cx";
import { translate } from "./translate";
import { toneSurface, type Tone } from "./tone";

interface BadgeProps {
  tone?: Tone;
  size?: "sm" | "md";
  className?: string;
  children: React.ReactNode;
}

/** A small pill for a status. */
export function Badge({ tone = "neutral", size = "sm", className, children }: BadgeProps) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full font-semibold",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-0.5 text-sm",
        toneSurface[tone],
        className,
      )}
    >
      {translate(children)}
    </span>
  );
}
