"use client";

import { daysAgo, toIsoDate } from "@/lib/format";
import type { DateRange } from "@/lib/endpoints";
import { t } from "@/lib/i18n";
import { cx, Text } from "./ui";

function startOfMonth() {
  const now = new Date();
  return toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
}

const presets = [
  { label: "Today", range: () => ({ from: daysAgo(0), to: daysAgo(0) }) },
  { label: "Yesterday", range: () => ({ from: daysAgo(1), to: daysAgo(1) }) },
  { label: "Last 7 days", range: () => ({ from: daysAgo(6), to: daysAgo(0) }) },
  { label: "This month", range: () => ({ from: startOfMonth(), to: daysAgo(0) }) },
  { label: "Last 30 days", range: () => ({ from: daysAgo(29), to: daysAgo(0) }) },
];

export function todayRange(): DateRange {
  return presets[0].range();
}

export function DateRangePicker({ value, onChange }: { value: DateRange; onChange: (range: DateRange) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1 shadow-card [scrollbar-width:none]">
        {presets.map((preset) => {
          const range = preset.range();
          const active = range.from === value.from && range.to === value.to;
          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(range)}
              className={cx(
                "shrink-0 rounded-[10px] px-3 py-1.5 text-sm font-semibold",
                active ? "bg-brand-soft text-brand-strong" : "text-muted hover:bg-page hover:text-ink",
              )}
            >
              {t(preset.label)}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 text-sm">
        <input
          type="date"
          aria-label="From"
          value={value.from}
          max={value.to}
          onChange={(event) => event.target.value && onChange({ ...value, from: event.target.value })}
          className="h-10 rounded-[10px] border border-line-strong bg-surface px-2.5 shadow-card"
        />
        <Text as="span" tone="muted">
          to
        </Text>
        <input
          type="date"
          aria-label="To"
          value={value.to}
          min={value.from}
          onChange={(event) => event.target.value && onChange({ ...value, to: event.target.value })}
          className="h-10 rounded-[10px] border border-line-strong bg-surface px-2.5 shadow-card"
        />
      </div>
    </div>
  );
}
