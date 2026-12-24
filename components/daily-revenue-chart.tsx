"use client";

import { useState } from "react";
import { formatDay, formatMoney, toIsoDate } from "@/lib/format";
import type { DailySales } from "@/lib/types";
import { Text } from "./ui";

/** The API only returns days that had sales; fill the gaps so the x-axis is real time. */
function fillDays(rows: DailySales[], from: string, to: string): DailySales[] {
  const byDate = new Map(rows.map((row) => [row.date, row]));
  const days: DailySales[] = [];
  const cursor = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  while (cursor <= end && days.length < 400) {
    const date = toIsoDate(cursor);
    days.push(byDate.get(date) ?? { date, numberOfSales: 0, revenue: 0 });
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

/** A tidy max for the y-axis: 1, 2 or 5 times a power of ten. */
function niceCeiling(value: number) {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((s) => s * power >= value) ?? 10;
  return step * power;
}

export function DailyRevenueChart({
  rows,
  from,
  to,
  compact = false,
}: {
  rows: DailySales[];
  from: string;
  to: string;
  /** Shorter, without the table toggle: for the overview page. */
  compact?: boolean;
}) {
  const height = compact ? 160 : 220;
  const [hovered, setHovered] = useState<number | null>(null);
  const days = fillDays(rows, from, to);
  const max = niceCeiling(Math.max(...days.map((d) => d.revenue)));
  // Leave room between date labels; the compact chart is often phone-width.
  const labelEvery = Math.ceil(days.length / (compact ? 4 : 8));
  const active = hovered === null ? null : days[hovered];

  if (days.length < 2) return null;

  return (
    <figure>
      <div className="relative">
        <div className="flex">
          <Text as="div" tone="muted" size="xs" className="relative w-16 shrink-0 text-right" style={{ height }}>
            <span className="absolute top-0 right-2 -translate-y-1/2">{formatMoney(max)}</span>
            <span className="absolute top-1/2 right-2 -translate-y-1/2">{formatMoney(max / 2)}</span>
            <span className="absolute right-2 bottom-0 translate-y-1/2">$0</span>
          </Text>

          <div
            className="relative flex flex-1 items-end border-b border-line-strong"
            style={{ height }}
            onMouseLeave={() => setHovered(null)}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-line" />
            <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-line" />

            {days.map((day, index) => (
              <div
                key={day.date}
                onMouseEnter={() => setHovered(index)}
                className="relative flex h-full flex-1 items-end justify-center px-px"
              >
                <div
                  className={
                    hovered === index
                      ? "w-full max-w-7 rounded-t-[4px] bg-brand-strong"
                      : "w-full max-w-7 rounded-t-[4px] bg-brand"
                  }
                  style={{ height: `${(day.revenue / max) * 100}%`, minHeight: day.revenue > 0 ? 2 : 0 }}
                />
              </div>
            ))}

            {active ? (
              <div
                role="status"
                className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-[10px] bg-ink px-3 py-2 text-sm whitespace-nowrap text-white shadow-raised"
                style={{ left: `${((hovered! + 0.5) / days.length) * 100}%` }}
              >
                <p className="font-semibold">{formatMoney(active.revenue)}</p>
                <p className="text-white/70">
                  {formatDay(active.date)}, {active.numberOfSales} {active.numberOfSales === 1 ? "sale" : "sales"}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        <Text as="div" tone="muted" size="xs" className="ml-16 flex pt-2">
          {days.map((day, index) => (
            <span key={day.date} className="flex-1 text-center whitespace-nowrap">
              {index % labelEvery === 0 ? formatDay(day.date) : ""}
            </span>
          ))}
        </Text>
      </div>

      {compact ? null : (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-muted hover:text-ink">Show as a table</summary>
          <table className="mt-2 w-full max-w-md">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-1 font-medium">Day</th>
                <th className="py-1 text-right font-medium">Sales</th>
                <th className="py-1 text-right font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr key={day.date} className="border-t border-line">
                  <td className="py-1">{formatDay(day.date)}</td>
                  <td className="py-1 text-right">{day.numberOfSales}</td>
                  <td className="py-1 text-right">{formatMoney(day.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </figure>
  );
}
