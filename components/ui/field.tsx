"use client";

import { useId } from "react";
import { t } from "@/lib/i18n";
import { cx } from "./cx";

const inputStyles =
  "h-11 w-full rounded-[10px] border border-line-strong bg-surface px-3.5 text-ink shadow-card placeholder:text-muted/80 " +
  "focus:border-brand focus:ring-4 focus:ring-brand/15 focus:outline-none disabled:bg-page disabled:text-muted";

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
}

export function Field({ label, hint, className, ...rest }: FieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-soft">
        {t(label)}
      </label>
      <input id={id} className={inputStyles} {...rest} />
      {hint ? <p className="mt-1 text-sm text-muted">{hint}</p> : null}
    </div>
  );
}

interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
}

export function SelectField({ label, className, children, ...rest }: SelectFieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-soft">
        {t(label)}
      </label>
      <select id={id} className={inputStyles} {...rest}>
        {children}
      </select>
    </div>
  );
}

export function Input({ className, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(inputStyles, className)} {...rest} />;
}
