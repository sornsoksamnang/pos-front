import { t } from "@/lib/i18n";
import { cx } from "./cx";

const widths = { wide: "max-w-[1400px]", form: "max-w-3xl", narrow: "max-w-lg" };

/** The frame of every staff screen: centred, with the same margins. */
export function Page({ width = "wide", children }: { width?: keyof typeof widths; children: React.ReactNode }) {
  return <main className={cx("mx-auto p-4 sm:p-6 lg:p-8", widths[width])}>{children}</main>;
}

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">{t(title)}</h1>
        {description ? <p className="mt-1 text-muted">{description}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}
