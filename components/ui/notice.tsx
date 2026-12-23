import { cx } from "./cx";
import { toneSurface, type Tone } from "./tone";

interface NoticeProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: Tone;
}

/** A message in a soft coloured box: something to know (go), to watch (warn) or to fix (stop). */
export function Notice({ tone = "neutral", className, ...rest }: NoticeProps) {
  return <div className={cx("rounded-xl px-4 py-3", toneSurface[tone], className)} {...rest} />;
}

/** What went wrong with a form or a request; shows nothing while there is no message. */
export function ErrorNote({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-[10px] border border-stop/20 bg-stop-soft px-3.5 py-2.5 text-sm text-stop">
      {children}
    </p>
  );
}
