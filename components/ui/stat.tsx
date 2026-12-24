import { t } from "@/lib/i18n";
import { cx } from "./cx";
import { Text } from "./text";

interface StatProps {
  label: string;
  value: React.ReactNode;
  /** A line, or a few <Text as="dd"> lines, under the figure. */
  note?: React.ReactNode;
  highlight?: boolean;
}

/** A small figure in a grey box, for popups and side sheets. Goes inside a <dl>. */
export function Stat({ label, value, note, highlight }: StatProps) {
  return (
    <div className={cx("rounded-xl p-3.5", highlight ? "bg-brand-soft text-brand-strong" : "bg-page")}>
      <Text as="dt" size="sm" tone={highlight ? undefined : "muted"}>
        {t(label)}
      </Text>
      <dd className="truncate text-xl font-bold">{value}</dd>
      {typeof note === "string" ? (
        <Text as="dd" tone="muted" size="sm">
          {note}
        </Text>
      ) : (
        note
      )}
    </div>
  );
}
