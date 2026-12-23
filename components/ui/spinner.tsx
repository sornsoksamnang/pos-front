import { cx } from "./cx";

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        "inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent",
        className,
      )}
    />
  );
}

/** Fills a card or panel while its data loads. */
export function Loading() {
  return (
    <div className="grid place-items-center py-10">
      <Spinner className="text-brand" />
    </div>
  );
}
