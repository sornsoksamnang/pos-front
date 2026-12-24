const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatMoney(value: number | null | undefined) {
  return value == null ? "–" : money.format(value);
}

const wholeNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Riel, written the way shops in Cambodia do: 41,000៛ */
export function formatRiel(value: number | null | undefined) {
  return value == null ? "–" : `${wholeNumber.format(value)}៛`;
}

/** Dollars in riel to the nearest 100, the smallest note; mirrors Money#khr on the server. */
export function toRiel(dollars: number, rate: number | null | undefined) {
  if (!rate || rate <= 0) return null;
  return Math.round((dollars * rate) / 100) * 100;
}

/** Round to cents the way the server does, so totals shown before a sale match the receipt. */
export function roundMoney(value: number) {
  // toFixed first: 1.005 * 100 is 100.49999999999999 in binary, but is meant as 100.5.
  return Math.round(Number((value * 100).toFixed(6))) / 100;
}

// The API sends LocalDateTime without a zone ("2026-12-13T09:41:00"), which the
// browser already reads as local time. That matches the shop's clock.
export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function formatDay(isoDate: string) {
  return new Date(`${isoDate}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** yyyy-MM-dd in local time, which is what the report and sales endpoints expect. */
export function toIsoDate(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function daysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return toIsoDate(date);
}

export const paymentLabel = { CASH: "Cash", CARD: "Card", QR: "QR", SPLIT: "Split", CREDIT: "Exchange" } as const;

/** The ways someone can choose to pay. */
export const payMethods = ["CASH", "CARD", "QR"] as const;
