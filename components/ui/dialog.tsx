"use client";

import { useEffect, useId, useRef } from "react";
import { t } from "@/lib/i18n";
import { cx } from "./cx";

interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  width?: string;
  /** "sheet" slides in from the right on wide screens and up from the bottom on phones. */
  variant?: "modal" | "sheet";
}

/** Native <dialog>: gives us focus trapping, Esc to close and a backdrop for free. */
export function Dialog({ open, title, onClose, children, width = "max-w-md", variant = "modal" }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!open) return;
    dialog.showModal();
    // Also runs when Next.js keeps this page hidden after going to another one: a modal left open there
    // would block every click on the new page.
    return () => dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => {
        // "close" arrives late; ignore it when the dialog has been opened again since.
        if (!ref.current?.open) onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className={cx(
        "bg-surface p-0 text-ink shadow-raised",
        variant === "sheet" ? "sheet" : cx("m-auto w-[calc(100%-2rem)] rounded-2xl", width),
      )}
    >
      {open ? (
        <div className={variant === "sheet" ? "flex h-full flex-col p-5 sm:p-6" : "p-6"}>
          <div className="mb-5 flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-xl font-semibold">
              {t(title)}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-m-1.5 rounded-full p-1.5 text-muted hover:bg-page hover:text-ink"
            >
              <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
