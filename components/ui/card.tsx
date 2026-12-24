import { t } from "@/lib/i18n";
import { cx } from "./cx";

/** The white rounded panel most content sits in. */
export function Card({
  title,
  action,
  className,
  children,
}: {
  title?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cx("min-w-0 rounded-2xl border border-line bg-surface shadow-card", className)}>
      {title ? (
        <header className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
          <h2 className="font-semibold">{t(title)}</h2>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}
