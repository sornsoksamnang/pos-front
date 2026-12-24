import { t } from "@/lib/i18n";
import { cx } from "./cx";
import { Text } from "./text";

interface StatCardProps {
  label: string;
  /** Null while loading. */
  value: string | null;
  note?: string;
  /** Colours the note, for a figure that can't be taken at face value. */
  warn?: boolean;
  /** The one figure on the screen that matters most. */
  highlight?: boolean;
}

/** One headline figure. */
export function StatCard({ label, value, note, warn, highlight }: StatCardProps) {
  const quiet = highlight ? "text-white/80" : undefined;
  return (
    <div
      className={cx(
        "min-w-0 rounded-2xl p-4 shadow-card sm:p-5",
        highlight ? "bg-brand text-white" : "border border-line bg-surface",
      )}
    >
      <Text size="sm" weight="medium" tone={highlight ? undefined : "muted"} className={quiet}>
        {t(label)}
      </Text>
      <p className="mt-2 truncate text-2xl font-bold tracking-tight sm:text-3xl">{value ?? "–"}</p>
      {note ? (
        <Text size="sm" tone={highlight ? undefined : warn ? "warn" : "muted"} className={cx("mt-1", quiet)}>
          {note}
        </Text>
      ) : null}
    </div>
  );
}
