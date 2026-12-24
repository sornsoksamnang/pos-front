import { cx } from "./cx";
import { translate } from "./translate";

export type TextTone = "ink" | "soft" | "muted" | "go" | "warn" | "stop";
type TextSize = "xs" | "sm" | "base" | "lg" | "xl" | "2xl" | "3xl";
type TextWeight = "normal" | "medium" | "semibold" | "bold";

const tones: Record<TextTone, string> = {
  ink: "text-ink",
  soft: "text-ink-soft",
  muted: "text-muted",
  go: "text-brand-strong",
  warn: "text-warn",
  stop: "text-stop",
};

const sizes: Record<TextSize, string> = {
  xs: "text-xs",
  sm: "text-sm",
  base: "text-base",
  lg: "text-lg",
  xl: "text-xl",
  "2xl": "text-2xl",
  "3xl": "text-3xl",
};

const weights: Record<TextWeight, string> = {
  normal: "font-normal",
  medium: "font-medium",
  semibold: "font-semibold",
  bold: "font-bold",
};

interface TextProps extends React.HTMLAttributes<HTMLElement> {
  as?: "p" | "span" | "div" | "dt" | "dd" | "strong";
  /** Leave tone, size or weight out to inherit it from the parent. */
  tone?: TextTone;
  size?: TextSize;
  weight?: TextWeight;
}

/** Coloured text: <Text tone="stop" size="sm">Sold out</Text>. */
export function Text({ as: Tag = "p", tone, size, weight, className, children, ...rest }: TextProps) {
  return (
    <Tag
      className={cx(tone && tones[tone], size && sizes[size], weight && weights[weight], className) || undefined}
      {...rest}
    >
      {translate(children)}
    </Tag>
  );
}
