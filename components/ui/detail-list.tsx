import { cx } from "./cx";
import { Text } from "./text";

/** Facts about one thing, a label on the left and its value on the right. */
export function DetailList({
  rows,
  className,
}: {
  rows: [label: string, value: React.ReactNode][];
  className?: string;
}) {
  return (
    <dl className={cx("divide-y divide-line text-sm", className)}>
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 py-2.5">
          <Text as="dt" tone="muted">
            {label}
          </Text>
          <dd className="text-right font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
