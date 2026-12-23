"use client";

import { ProductThumb } from "@/components/product-thumb";
import { useState } from "react";
import { useStoreSettings } from "@/components/store-settings";
import { useToast } from "@/components/toast";
import { Button, cx, ErrorNote, Field, Notice, Spinner, Text } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { orders } from "@/lib/endpoints";
import { formatDateTime, formatMoney, formatRiel, paymentLabel, roundMoney, toRiel } from "@/lib/format";
import type { OnlineOrder, OrderStatus, PaymentMethod, Receipt } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { OrderStatusBadge } from "./orders";

type Mode = "view" | "cancel" | "ring-up";

export function OrderDetail({
  orderId,
  onChanged,
  onCompleted,
  onShowReceipt,
}: {
  orderId: number;
  onChanged: () => void;
  onCompleted: (receipt: Receipt) => void;
  onShowReceipt: (saleId: number) => void;
}) {
  const toast = useToast();
  const order = useResource(`order-${orderId}`, () => orders.get(orderId));
  const [mode, setMode] = useState<Mode>("view");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyNote, setVerifyNote] = useState("");

  if (!order.data) {
    return order.error ? <ErrorNote>{order.error}</ErrorNote> : <Spinner />;
  }
  const o: OnlineOrder = order.data;
  const short = o.items.filter((item) => item.inStock !== null && item.inStock < item.quantity);

  async function verifyPayment() {
    setVerifying(true);
    setVerifyNote("");
    try {
      const result = await orders.verifyPayment(o.id);
      if (result.paid) {
        toast(`Order ${o.code}: ${result.message}.`);
        order.reload();
        onChanged();
      } else {
        setVerifyNote(result.message);
      }
    } catch (err) {
      setVerifyNote(errorMessage(err));
    } finally {
      setVerifying(false);
    }
  }

  async function move(status: OrderStatus, reason?: string) {
    setBusy(true);
    setError("");
    try {
      await orders.setStatus(o.id, status, reason);
      toast(status === "CANCELLED" ? `Order ${o.code} cancelled.` : `Order ${o.code} updated.`);
      setMode("view");
      order.reload();
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (mode === "cancel") {
    return (
      <CancelForm
        order={o}
        busy={busy}
        error={error}
        onBack={() => setMode("view")}
        onCancel={(r) => move("CANCELLED", r)}
      />
    );
  }
  if (mode === "ring-up") {
    return o.paidAt ? (
      <HandOverForm order={o} onBack={() => setMode("view")} onCompleted={onCompleted} />
    ) : (
      <RingUpForm order={o} onBack={() => setMode("view")} onCompleted={onCompleted} />
    );
  }

  const open = o.status === "PENDING" || o.status === "CONFIRMED" || o.status === "READY";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
      <div>
        <div className="flex items-center gap-3">
          <p className="text-2xl font-bold tracking-wide tabular-nums">{o.code}</p>
          <OrderStatusBadge status={o.status} />
        </div>
        <Text tone="muted">Placed {formatDateTime(o.createdAt)}</Text>
      </div>

      {o.paidAt ? (
        <Notice tone={o.status === "CANCELLED" ? "stop" : "go"}>
          <strong>Paid {formatMoney(o.paidAmount)} by KHQR</strong> on {formatDateTime(o.paidAt)}.{" "}
          {o.status === "CANCELLED"
            ? "The order was cancelled: refund the customer."
            : o.status === "COMPLETED"
              ? null
              : "Hand it over without taking money."}
        </Notice>
      ) : o.payBy === "KHQR" && open ? (
        <Notice tone="warn" className="space-y-2.5 text-sm">
          <p>
            The customer chose to pay by KHQR, but Bakong hasn&apos;t confirmed a payment yet. If they say they paid,
            verify it; if they haven&apos;t, take payment when they collect.
          </p>
          <Button size="sm" busy={verifying} onClick={verifyPayment}>
            Verify payment
          </Button>
          {verifyNote ? <p className="font-medium text-ink">{verifyNote}</p> : null}
        </Notice>
      ) : null}

      <div className="rounded-xl bg-page p-3.5">
        <p className="font-semibold">{o.customerName}</p>
        <a href={`tel:${o.phone}`} className="font-semibold text-brand-strong hover:underline">
          {o.phone}
        </a>
        {o.note ? <p className="mt-2 text-sm">“{o.note}”</p> : null}
      </div>

      <section>
        <h3 className="mb-2 font-semibold">Items</h3>
        <ul className="divide-y divide-line rounded-xl border border-line">
          {o.items.map((item) => {
            const low = item.inStock !== null && item.inStock < item.quantity;
            return (
              <li key={item.productId} className="flex items-start gap-3 px-3.5 py-3">
                <ProductThumb
                  product={{
                    name: item.productName,
                    imagePath: item.imagePath,
                  }}
                  size="sm"
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {item.quantity} × {item.productName}
                  </span>
                  <Text as="span" size="sm" tone={low ? "stop" : "muted"} weight={low ? "semibold" : undefined}>
                    {open ? (low ? `Only ${item.inStock} in stock` : `${item.inStock} in stock`) : null}
                  </Text>
                </span>
                <span className="font-semibold tabular-nums">{formatMoney(item.amount)}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 flex justify-between px-1">
          <Text as="span" tone="muted">
            Subtotal at order time
          </Text>
          <span className="font-semibold tabular-nums">{formatMoney(o.subtotal)}</span>
        </p>
      </section>

      {o.status === "CANCELLED" && o.cancelReason ? <Notice tone="stop">Cancelled: {o.cancelReason}</Notice> : null}

      {error ? <ErrorNote>{error}</ErrorNote> : null}
      {open && short.length > 0 ? (
        <Notice tone="warn" className="text-sm">
          Not enough stock to fill this order. Restock it or call the customer before confirming.
        </Notice>
      ) : null}

      <div className="mt-auto space-y-2">
        {o.status === "PENDING" ? (
          <Button variant="primary" className="h-12 w-full" busy={busy} onClick={() => move("CONFIRMED")}>
            Confirm order
          </Button>
        ) : null}
        {o.status === "CONFIRMED" ? (
          <Button variant="primary" className="h-12 w-full" busy={busy} onClick={() => move("READY")}>
            Mark ready to collect
          </Button>
        ) : null}
        {o.status === "CONFIRMED" || o.status === "READY" ? (
          <Button
            variant={o.status === "READY" ? "primary" : "secondary"}
            className="h-12 w-full"
            disabled={short.length > 0}
            onClick={() => setMode("ring-up")}
          >
            {o.paidAt ? "Customer is here: hand over" : "Customer is here: ring up"}
          </Button>
        ) : null}
        {open ? (
          <Button variant="ghost" className="w-full text-stop" onClick={() => setMode("cancel")}>
            Cancel order
          </Button>
        ) : null}
        {o.saleId ? (
          <Button className="w-full" onClick={() => onShowReceipt(o.saleId!)}>
            Show receipt #{o.saleId}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function CancelForm({
  order,
  busy,
  error,
  onBack,
  onCancel,
}: {
  order: OnlineOrder;
  busy: boolean;
  error: string;
  onBack: () => void;
  onCancel: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onCancel(reason);
      }}
    >
      <p>
        Cancel order <strong>{order.code}</strong> for {order.customerName}? They see the reason when they check their
        order.
      </p>
      <Field
        label="Reason"
        required
        maxLength={255}
        placeholder="e.g. Sold out, customer didn't come"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        autoFocus
      />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onBack}>
          Back
        </Button>
        <Button type="submit" variant="danger" className="flex-1" busy={busy}>
          Cancel order
        </Button>
      </div>
    </form>
  );
}

const methods: PaymentMethod[] = ["CASH", "CARD", "QR"];

function RingUpForm({
  order,
  onBack,
  onCompleted,
}: {
  order: OnlineOrder;
  onBack: () => void;
  onCompleted: (receipt: Receipt) => void;
}) {
  const { settings } = useStoreSettings();
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [dollars, setDollars] = useState("");
  const [riel, setRiel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const taxRate = settings?.taxRate ?? 0;
  const total = roundMoney(order.subtotal + roundMoney((order.subtotal * taxRate) / 100));
  const rate = settings?.exchangeRate ?? null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const exact = !dollars && !riel;
      const receipt = await orders.complete(order.id, {
        paymentMethod: method,
        amountPaid: method === "CASH" ? (exact ? total : Number(dollars) || undefined) : undefined,
        amountPaidKhr: method === "CASH" && riel ? Number(riel) : undefined,
      });
      onCompleted(receipt);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
      <div className="rounded-xl bg-page p-4">
        <Text tone="muted">
          {order.code} for {order.customerName}
        </Text>
        <p className="text-3xl font-bold tabular-nums">{formatMoney(total)}</p>
        {rate ? <Text tone="muted">{formatRiel(toRiel(total, rate))}</Text> : null}
        <Text tone="muted" size="sm" className="mt-1">
          {taxRate > 0 ? `Includes VAT ${taxRate}%. ` : ""}Charged at today&apos;s prices.
        </Text>
      </div>

      <fieldset>
        <legend className="mb-2 font-semibold">Payment</legend>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-page p-1">
          {methods.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={method === m}
              onClick={() => setMethod(m)}
              className={cx(
                "rounded-[10px] py-2.5 text-sm font-semibold",
                method === m ? "bg-surface text-ink shadow-card" : "text-muted",
              )}
            >
              {paymentLabel[m]}
            </button>
          ))}
        </div>
      </fieldset>

      {method === "CASH" ? (
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Cash received ($)"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={dollars}
            onChange={(e) => setDollars(e.target.value)}
            placeholder={total.toFixed(2)}
          />
          <Field
            label="Riel"
            type="number"
            inputMode="numeric"
            min={0}
            step="100"
            value={riel}
            onChange={(e) => setRiel(e.target.value)}
            placeholder="0"
          />
          <Text tone="muted" size="sm" className="col-span-2">
            Leave both empty if the customer paid the exact amount.
          </Text>
        </div>
      ) : null}

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <div className="mt-auto flex gap-2">
        <Button className="flex-1" onClick={onBack}>
          Back
        </Button>
        <Button type="submit" variant="primary" className="h-12 flex-[2]" busy={busy}>
          Take {formatMoney(total)}
        </Button>
      </div>
    </form>
  );
}

/** A KHQR-paid order: the sale is recorded at the price paid, with nothing more to take. */
function HandOverForm({
  order,
  onBack,
  onCompleted,
}: {
  order: OnlineOrder;
  onBack: () => void;
  onCompleted: (receipt: Receipt) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onCompleted(await orders.complete(order.id, { paymentMethod: "QR" }));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
      <div className="rounded-xl bg-brand-soft p-4 text-brand-strong">
        <p>
          {order.code} for {order.customerName}
        </p>
        <p className="text-3xl font-bold tabular-nums">Paid {formatMoney(order.paidAmount)}</p>
        <p className="mt-1 text-sm">By KHQR on {order.paidAt ? formatDateTime(order.paidAt) : ""}. Take no money.</p>
      </div>
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="mt-auto flex gap-2">
        <Button className="flex-1" onClick={onBack}>
          Back
        </Button>
        <Button type="submit" variant="primary" className="h-12 flex-[2]" busy={busy}>
          Hand over and finish
        </Button>
      </div>
    </form>
  );
}
