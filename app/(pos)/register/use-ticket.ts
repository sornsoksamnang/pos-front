"use client";

import { useState } from "react";
import { roundMoney, toRiel } from "@/lib/format";
import type { Customer, NewSale, PaymentMethod, Product, StoreSettings } from "@/lib/types";
import { lineDiscount, priceCart, type CartLine, type DiscountMode } from "./cart";

/** What a held sale remembers. Prices aren't in it: a resumed sale uses the prices of that moment. */
interface SavedCart {
  lines: { productId: number; quantity: number; serials: string[]; discount: string }[];
  discountMode: DiscountMode;
  discountInput: string;
  customer: Customer | null;
}

/** Everything about the sale being rung up: lines, discount, customer, payment and (for admins) the sale time. */
export function useTicket(settings: StoreSettings | undefined, exchangeCredit: number) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [discountMode, setDiscountMode] = useState<DiscountMode>("none");
  const [discountInput, setDiscountInput] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("CASH");
  const [splitMethod, setSplitMethod] = useState<"CARD" | "QR" | null>(null);
  const [splitInput, setSplitInput] = useState("");
  const [pointsInput, setPointsInput] = useState("");
  const [received, setReceived] = useState("");
  const [receivedKhr, setReceivedKhr] = useState("");
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [saleTime, setSaleTime] = useState("");
  const [saleTimeInFuture, setSaleTimeInFuture] = useState(false);

  const rate = settings?.exchangeRate;
  const pointsOn = (settings?.pointsPerDollar ?? 0) > 0 && customer !== null && customer.points > 0;
  const points = pointsOn ? Math.max(0, Math.floor(Number(pointsInput) || 0)) : 0;
  // Rounded down to the cent, like the server; toFixed clears binary noise such as 28.999999.
  const pointsDiscount = Math.floor(Number((points * (settings?.pointValue ?? 0) * 100).toFixed(4))) / 100;
  const priced = priceCart(lines, {
    mode: discountMode,
    discountInput: Number(discountInput),
    taxRate: settings?.taxRate ?? 0,
    pointsDiscount,
  });
  const { total } = priced;
  const pointsProblem = points > (customer?.points ?? 0) || priced.pointsTooMany;

  // Returned goods pay first, then the card or QR part; the main payment method takes the rest.
  const credit = Math.min(exchangeCredit, total);
  const splitAmount = splitMethod ? Math.max(0, roundMoney(Number(splitInput) || 0)) : 0;
  const due = Math.max(0, roundMoney(total - credit - splitAmount));
  const splitProblem = splitMethod !== null && (splitAmount <= 0 || splitAmount >= roundMoney(total - credit));
  const coveredByCredit = exchangeCredit > 0 && total <= exchangeCredit;
  const dueKhr = toRiel(due, rate);

  // Cash can be dollars, riel or both. Like the server, riel is compared to the total in riel
  // (rounded to 100), and the change is worked out in dollars, then shown in riel too.
  const paidUsd = Number(received) || 0;
  const paidKhr = rate ? Number(receivedKhr) || 0 : 0;
  const cashGiven = received !== "" || paidKhr > 0;
  const enough = paidKhr > 0 && rate && dueKhr != null ? paidUsd * rate + paidKhr >= dueKhr : paidUsd >= due;
  const paidInDollars = roundMoney(paidUsd + (paidKhr > 0 && rate ? paidKhr / rate : 0));
  const change =
    payment !== "CASH" || !cashGiven || coveredByCredit
      ? 0
      : enough
        ? Math.max(0, roundMoney(paidInDollars - due))
        : roundMoney(paidInDollars - due);
  const cashShort = payment === "CASH" && !coveredByCredit && (!cashGiven || !enough);
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const missingSerials = lines.some((line) => line.product.tracksSerial && line.serials.length !== line.quantity);

  function quantityOf(productId: number) {
    return lines.find((line) => line.product.id === productId)?.quantity ?? 0;
  }

  /** Returns false when there's no more stock to add. */
  function add(product: Product, serial?: string) {
    const line = lines.find((l) => l.product.id === product.id);
    if (serial && line?.serials.includes(serial)) return true;
    // A scanned IMEI first fills a unit that is on the ticket without one.
    const fills = serial !== undefined && line !== undefined && line.serials.length < line.quantity;
    if (!fills && quantityOf(product.id) >= product.branchUnit) return false;
    const more = serial ? [serial] : [];
    // Work from the latest lines: a fast double tap must not add the product twice.
    setLines((current) =>
      current.some((l) => l.product.id === product.id)
        ? current.map((l) =>
            l.product.id === product.id
              ? {
                  ...l,
                  product,
                  quantity: fills ? l.quantity : Math.min(l.quantity + 1, product.branchUnit),
                  serials: [...l.serials, ...more],
                }
              : l,
          )
        : [...current, { product, quantity: 1, serials: more, discount: "" }],
    );
    return true;
  }

  function setQuantity(productId: number, quantity: number) {
    setLines((current) =>
      current.flatMap((line) => {
        if (line.product.id !== productId) return [line];
        if (quantity <= 0) return [];
        const units = Math.min(quantity, line.product.branchUnit);
        return [{ ...line, quantity: units, serials: line.serials.slice(0, units) }];
      }),
    );
  }

  function updateLine(productId: number, changes: Partial<Pick<CartLine, "serials" | "discount">>) {
    setLines((current) => current.map((line) => (line.product.id === productId ? { ...line, ...changes } : line)));
  }

  /** Takes over new prices and stock, e.g. after the server said they changed. */
  function refresh(latest: Product[]) {
    setLines((current) =>
      current.map((line) => ({ ...line, product: latest.find((p) => p.id === line.product.id) ?? line.product })),
    );
  }

  function changeDiscountMode(mode: DiscountMode) {
    setDiscountMode(mode);
    setDiscountInput("");
  }

  function changePayment(method: PaymentMethod) {
    setPayment(method);
    if (splitMethod === method) changeSplit(null);
  }

  function changeSplit(method: "CARD" | "QR" | null) {
    setSplitMethod(method);
    if (method === null) setSplitInput("");
    if (method === payment) setPayment("CASH");
  }

  function changeCustomer(next: Customer | null) {
    setCustomer(next);
    setPointsInput("");
  }

  function changeSaleTime(value: string) {
    setSaleTime(value);
    // Checked when the time is picked, not on every render, so the answer doesn't drift.
    setSaleTimeInFuture(value !== "" && new Date(value).getTime() > Date.now());
  }

  function clear() {
    setLines([]);
    changeDiscountMode("none");
    setPayment("CASH");
    changeSplit(null);
    setReceived("");
    setReceivedKhr("");
    changeCustomer(null);
    changeSaleTime("");
  }

  function save(): string {
    const cart: SavedCart = {
      lines: lines.map(({ product, ...line }) => ({ ...line, productId: product.id })),
      discountMode,
      discountInput,
      customer,
    };
    return JSON.stringify(cart);
  }

  /** Puts a held sale back. Returns the products that can't be sold any more, or not that many. */
  function restore(cart: SavedCart, latest: Product[]) {
    const short: string[] = [];
    const restored = cart.lines.flatMap(({ productId, ...line }) => {
      const product = latest.find((p) => p.id === productId);
      const quantity = Math.min(line.quantity, product?.active ? product.branchUnit : 0);
      if (quantity < line.quantity) short.push(product?.name ?? `#${productId}`);
      return product && quantity > 0 ? [{ ...line, product, quantity, serials: line.serials.slice(0, quantity) }] : [];
    });
    clear();
    setLines(restored);
    setDiscountMode(cart.discountMode);
    setDiscountInput(cart.discountInput);
    setCustomer(cart.customer);
    return short;
  }

  function toRequest(): NewSale {
    const percent = Number(discountInput);
    return {
      productSold: lines.map((line) => ({
        productId: line.product.id,
        numberOfUnit: line.quantity,
        ...(line.product.tracksSerial ? { serials: line.serials } : {}),
        ...(lineDiscount(line) > 0 ? { discountAmount: lineDiscount(line) } : {}),
      })),
      paymentMethod: payment,
      amountPaid: payment === "CASH" ? paidUsd : due,
      expectedTotal: total,
      ...(payment === "CASH" && paidKhr > 0 ? { amountPaidKhr: paidKhr } : {}),
      ...(splitMethod ? { otherPayments: [{ method: splitMethod, amount: splitAmount }] } : {}),
      ...(points > 0 ? { redeemPoints: points } : {}),
      ...(customer ? { customerId: customer.id } : {}),
      ...(discountMode === "amount" && priced.discount > 0 ? { discountAmount: priced.discount } : {}),
      ...(discountMode === "percent" && percent > 0 ? { discountPercent: percent } : {}),
      // datetime-local gives "2026-12-13T09:30"; the API wants seconds too.
      ...(saleTime ? { saleDate: `${saleTime}:00` } : {}),
    };
  }

  return {
    ...priced,
    lines,
    itemCount,
    taxRate: settings?.taxRate ?? 0,
    totalKhr: toRiel(total, rate),
    due,
    dueKhr,
    /** What a KHQR has to be made for; 0 when no part is paid by QR. */
    qrAmount: coveredByCredit ? 0 : payment === "QR" ? due : splitMethod === "QR" ? splitAmount : 0,
    exchangeRate: rate ?? null,
    discountMode,
    discountInput,
    payment,
    splitMethod,
    splitInput,
    splitProblem,
    pointsOn,
    pointsInput,
    pointsDiscount,
    pointsProblem,
    credit,
    coveredByCredit,
    /** Goods worth more than the new ones: this goes back in cash. */
    creditBack: roundMoney(exchangeCredit - credit),
    received,
    receivedKhr,
    change,
    changeKhr: change > 0 ? toRiel(change, rate) : null,
    customer,
    cashShort,
    saleTime,
    saleTimeInFuture,
    missingSerials,
    canCharge:
      lines.length > 0 &&
      !priced.discountTooLarge &&
      !cashShort &&
      !saleTimeInFuture &&
      !missingSerials &&
      !splitProblem &&
      !pointsProblem,
    quantityOf,
    add,
    setQuantity,
    updateLine,
    refresh,
    setDiscountMode: changeDiscountMode,
    setDiscountInput,
    setPayment: changePayment,
    setSplitMethod: changeSplit,
    setSplitInput,
    setPointsInput,
    setReceived,
    setReceivedKhr,
    setCustomer: changeCustomer,
    setSaleTime: changeSaleTime,
    clear,
    save,
    restore,
    toRequest,
  };
}

export type Ticket = ReturnType<typeof useTicket>;
