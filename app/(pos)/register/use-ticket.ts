"use client";

import { useState } from "react";
import { roundMoney, toRiel } from "@/lib/format";
import type { Customer, NewSale, PaymentMethod, Product, StoreSettings } from "@/lib/types";
import { priceCart, type CartLine, type DiscountMode } from "./cart";

/** Everything about the sale being rung up: lines, discount, customer, payment and (for admins) the sale time. */
export function useTicket(settings: Pick<StoreSettings, "taxRate" | "exchangeRate"> | undefined) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [discountMode, setDiscountMode] = useState<DiscountMode>("none");
  const [discountInput, setDiscountInput] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("CASH");
  const [received, setReceived] = useState("");
  const [receivedKhr, setReceivedKhr] = useState("");
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [saleTime, setSaleTime] = useState("");
  const [saleTimeInFuture, setSaleTimeInFuture] = useState(false);

  const rate = settings?.exchangeRate;
  const { subtotal, discount, tax, total, discountTooLarge } = priceCart(
    lines,
    discountMode,
    Number(discountInput),
    settings?.taxRate ?? 0,
  );
  const totalKhr = toRiel(total, rate);

  // Cash can be dollars, riel or both. Like the server, riel is compared to the total in riel
  // (rounded to 100), and the change is worked out in dollars, then shown in riel too.
  const paidUsd = Number(received) || 0;
  const paidKhr = rate ? Number(receivedKhr) || 0 : 0;
  const cashGiven = received !== "" || paidKhr > 0;
  const enough = paidKhr > 0 && rate && totalKhr != null ? paidUsd * rate + paidKhr >= totalKhr : paidUsd >= total;
  const paidInDollars = roundMoney(paidUsd + (paidKhr > 0 && rate ? paidKhr / rate : 0));
  const change =
    payment !== "CASH" || !cashGiven
      ? 0
      : enough
        ? Math.max(0, roundMoney(paidInDollars - total))
        : roundMoney(paidInDollars - total);
  const cashShort = payment === "CASH" && (!cashGiven || !enough);
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);

  function quantityOf(productId: number) {
    return lines.find((line) => line.product.id === productId)?.quantity ?? 0;
  }

  /** Returns false when there's no more stock to add. */
  function add(product: Product) {
    if (quantityOf(product.id) >= product.availableUnit) return false;
    // Work from the latest lines: a fast double tap must not add the product twice.
    setLines((current) =>
      current.some((line) => line.product.id === product.id)
        ? current.map((line) =>
            line.product.id === product.id
              ? { ...line, quantity: Math.min(line.quantity + 1, product.availableUnit) }
              : line,
          )
        : [...current, { product, quantity: 1 }],
    );
    return true;
  }

  function setQuantity(productId: number, quantity: number) {
    setLines((current) =>
      current.flatMap((line) => {
        if (line.product.id !== productId) return [line];
        if (quantity <= 0) return [];
        return [{ ...line, quantity: Math.min(quantity, line.product.availableUnit) }];
      }),
    );
  }

  function changeDiscountMode(mode: DiscountMode) {
    setDiscountMode(mode);
    setDiscountInput("");
  }

  function changeSaleTime(value: string) {
    setSaleTime(value);
    // Checked when the time is picked, not on every render, so the answer doesn't drift.
    setSaleTimeInFuture(value !== "" && new Date(value).getTime() > Date.now());
  }

  function clear() {
    setLines([]);
    setDiscountMode("none");
    setDiscountInput("");
    setPayment("CASH");
    setReceived("");
    setReceivedKhr("");
    setCustomer(null);
    changeSaleTime("");
  }

  function toRequest(): NewSale {
    const percent = Number(discountInput);
    return {
      productSold: lines.map((line) => ({ productId: line.product.id, numberOfUnit: line.quantity })),
      paymentMethod: payment,
      amountPaid: payment === "CASH" ? paidUsd : total,
      ...(payment === "CASH" && paidKhr > 0 ? { amountPaidKhr: paidKhr } : {}),
      ...(customer ? { customerId: customer.id } : {}),
      ...(discountMode === "amount" && discount > 0 ? { discountAmount: discount } : {}),
      ...(discountMode === "percent" && percent > 0 ? { discountPercent: percent } : {}),
      // datetime-local gives "2026-12-13T09:30"; the API wants seconds too.
      ...(saleTime ? { saleDate: `${saleTime}:00` } : {}),
    };
  }

  return {
    lines,
    itemCount,
    subtotal,
    discount,
    tax,
    taxRate: settings?.taxRate ?? 0,
    total,
    totalKhr,
    exchangeRate: rate ?? null,
    discountTooLarge,
    discountMode,
    discountInput,
    payment,
    received,
    receivedKhr,
    change,
    changeKhr: change > 0 ? toRiel(change, rate) : null,
    customer,
    cashShort,
    saleTime,
    saleTimeInFuture,
    canCharge: lines.length > 0 && !discountTooLarge && !cashShort && !saleTimeInFuture,
    quantityOf,
    add,
    setQuantity,
    setDiscountMode: changeDiscountMode,
    setDiscountInput,
    setPayment,
    setReceived,
    setReceivedKhr,
    setCustomer,
    setSaleTime: changeSaleTime,
    clear,
    toRequest,
  };
}

export type Ticket = ReturnType<typeof useTicket>;
