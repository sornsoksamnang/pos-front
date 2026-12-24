import { roundMoney } from "@/lib/format";
import type { Product } from "@/lib/types";

export interface CartLine {
  product: Product;
  quantity: number;
  serials: string[];
  /** Dollars off this line, as typed. */
  discount: string;
}

/** Everything that decides the total. */
export interface CartOptions {
  mode: DiscountMode;
  discountInput: number;
  taxRate: number;
  /** Dollars taken off by the customer's points. */
  pointsDiscount: number;
}

export type DiscountMode = "none" | "amount" | "percent";

export function lineTotal(line: CartLine) {
  return roundMoney(unitPrice(line.product) * line.quantity - lineDiscount(line));
}

/** Today's price: the promotion's while one runs. */
export function unitPrice(product: Product) {
  return product.promoPrice ?? product.salePrice ?? 0;
}

export function lineDiscount(line: CartLine) {
  return Math.max(0, roundMoney(Number(line.discount) || 0));
}

/**
 * Mirrors SaleServiceImpl#applyTotals on the server so the ticket shows what the receipt will say:
 * line discounts, then the sale's discount, then points, then VAT on what's left.
 */
export function priceCart(lines: CartLine[], { mode, discountInput, taxRate, pointsDiscount }: CartOptions) {
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + lineTotal(line), 0));
  const value = Number.isFinite(discountInput) && discountInput > 0 ? discountInput : 0;

  let discount = 0;
  if (mode === "amount") discount = roundMoney(value);
  if (mode === "percent") discount = roundMoney((subtotal * Math.min(value, 100)) / 100);

  const discountTooLarge = discount > subtotal || lines.some((line) => lineTotal(line) < 0);
  const afterDiscount = discountTooLarge ? subtotal : roundMoney(subtotal - discount);
  const pointsTooMany = pointsDiscount > afterDiscount;
  const taxable = pointsTooMany ? afterDiscount : roundMoney(afterDiscount - pointsDiscount);
  const tax = roundMoney((taxable * taxRate) / 100);
  const total = roundMoney(taxable + tax);
  // What counts towards a cashier's limit: everything taken off by hand.
  const lineDiscounts = roundMoney(lines.reduce((sum, line) => sum + lineDiscount(line), 0));
  return {
    subtotal,
    discount,
    tax,
    total,
    discountTooLarge,
    pointsTooMany,
    givenByHand: roundMoney(discount + lineDiscounts),
    beforeDiscounts: roundMoney(subtotal + lineDiscounts),
  };
}

/** Riel shortcuts: the exact amount, then the next round 10,000 / 50,000 / 100,000 above it. */
export function rielSuggestions(totalKhr: number | null) {
  if (!totalKhr || totalKhr <= 0) return [];
  const amounts = new Set<number>([totalKhr]);
  for (const step of [10_000, 50_000, 100_000]) {
    const rounded = Math.ceil(totalKhr / step) * step;
    if (rounded > totalKhr) amounts.add(rounded);
  }
  return [...amounts].sort((a, b) => a - b).slice(0, 3);
}

/** Banknote shortcuts for cash: the exact amount and the next few round amounts above it. */
export function cashSuggestions(total: number) {
  if (total <= 0) return [];
  const steps = [1, 5, 10, 20, 50, 100];
  const amounts = new Set<number>([total]);
  for (const step of steps) {
    const rounded = Math.ceil(total / step) * step;
    if (rounded > total) amounts.add(rounded);
    if (amounts.size >= 4) break;
  }
  return [...amounts].sort((a, b) => a - b);
}
