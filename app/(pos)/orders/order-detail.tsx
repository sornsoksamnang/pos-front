"use client";

import { ProductThumb } from "@/components/product-thumb";
import { useState } from "react";
import { DiscountApprovalDialog, useDiscountLimit } from "@/components/admin-approval";
import { useSession } from "@/components/session-provider";
import { useStoreSettings } from "@/components/store-settings";
import { useToast } from "@/components/toast";
import { Button, Choice, ErrorNote, Field, Notice, SelectField, Spinner, Text } from "@/components/ui";
import { SerialsField } from "@/components/serials-field";
import { errorMessage } from "@/lib/api";
import { orders } from "@/lib/endpoints";
import { formatDateTime, formatMoney, formatRiel, paymentLabel, roundMoney, toRiel } from "@/lib/format";
import type { Approval, OnlineOrder, OrderRefundMethod, OrderStatus, PaymentMethod, Receipt } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { useAction } from "@/lib/use-submit";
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
  const { busy, error, act } = useAction();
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
    await act(async () => {
      await orders.setStatus(o.id, status, reason);
      toast(status === "CANCELLED" ? `Order ${o.code} cancelled.` : `Order ${o.code} updated.`);
      setMode("view");
      order.reload();
      onChanged();
    });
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
        <Notice tone={o.status === "CANCELLED" && !o.refundedAt ? "stop" : "go"}>
          <strong>Paid {formatMoney(o.paidAmount)} by KHQR</strong> on {formatDateTime(o.paidAt)}.{" "}
          {o.status === "CANCELLED"
            ? o.refundedAt
              ? null
              : "The order was cancelled: refund the customer."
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

      {o.refundedAt ? (
        <Notice tone="go">
          <strong>Refunded {o.refundMethod === "CASH" ? "in cash" : "by bank transfer"}</strong> on{" "}
          {formatDateTime(o.refundedAt)}
          {o.refundedBy ? ` by ${o.refundedBy}` : ""}.{o.refundNote ? ` ${o.refundNote}` : ""}
        </Notice>
      ) : o.status === "CANCELLED" && o.paidAt ? (
        <RefundForm
          order={o}
          onRefunded={() => {
            toast(`Refund of order ${o.code} recorded.`);
            order.reload();
            onChanged();
          }}
        />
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

/** The money goes back outside the app (or from the drawer); this records that it did. */
function RefundForm({ order, onRefunded }: { order: OnlineOrder; onRefunded: () => void }) {
  const { isAdmin } = useSession();
  const [method, setMethod] = useState<OrderRefundMethod>("TRANSFER");
  const [note, setNote] = useState("");
  const { busy, error, act } = useAction();
  if (!isAdmin) return <Text tone="muted">An admin records the refund here once the money is given back.</Text>;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    await act(
      async () => {
        await orders.refund(order.id, method, note || undefined);
        onRefunded();
      },
      { stayBusy: true },
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-line p-3.5">
      <SelectField
        label="Money given back by"
        value={method}
        onChange={(e) => setMethod(e.target.value as OrderRefundMethod)}
      >
        <option value="TRANSFER">Bank transfer</option>
        <option value="CASH">Cash from your open drawer</option>
      </SelectField>
      <Field
        label="Note"
        maxLength={255}
        placeholder="e.g. transfer reference"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <ErrorNote>{error}</ErrorNote>
      <Button type="submit" variant="primary" className="w-full" busy={busy}>
        Record refund of {formatMoney(order.paidAmount)}
      </Button>
    </form>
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

/** One IMEI box for each product on the order that needs them. */
function OrderSerials({
  order,
  value,
  onChange,
}: {
  order: OnlineOrder;
  value: Record<number, string[]>;
  onChange: (value: Record<number, string[]>) => void;
}) {
  return order.items
    .filter((item) => item.tracksSerial)
    .map((item) => (
      <SerialsField
        key={item.productId}
        label={`IMEI: ${item.productName}`}
        required
        max={item.quantity}
        value={value[item.productId] ?? []}
        onChange={(serials) => onChange({ ...value, [item.productId]: serials })}
      />
    ));
}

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
  const [discountInput, setDiscountInput] = useState("");
  const [askingAdmin, setAskingAdmin] = useState(false);
  const needsAdmin = useDiscountLimit();
  const [serials, setSerials] = useState<Record<number, string[]>>({});
  const { busy, error, act } = useAction();

  const taxRate = settings?.taxRate ?? 0;
  const discount = Math.min(roundMoney(Number(discountInput) || 0), order.subtotal);
  const afterDiscount = roundMoney(order.subtotal - discount);
  const total = roundMoney(afterDiscount + roundMoney((afterDiscount * taxRate) / 100));
  const rate = settings?.exchangeRate ?? null;

  async function take(approval?: Approval) {
    if (!approval && needsAdmin(order.subtotal, discount)) {
      setAskingAdmin(true);
      return;
    }
    await act(
      async () => {
        const exact = !dollars && !riel;
        const receipt = await orders.complete(order.id, {
          paymentMethod: method,
          amountPaid: method === "CASH" ? (exact ? total : Number(dollars) || undefined) : undefined,
          amountPaidKhr: method === "CASH" && riel ? Number(riel) : undefined,
          discountAmount: discount > 0 ? discount : undefined,
          discountApproval: approval,
          serials,
        });
        onCompleted(receipt);
      },
      { stayBusy: true },
    );
  }

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void take();
        }}
        className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto"
      >
        <div className="rounded-xl bg-page p-4">
          <Text tone="muted">
            {order.code} for {order.customerName}
          </Text>
          <p className="text-3xl font-bold tabular-nums">{formatMoney(total)}</p>
          {rate ? <Text tone="muted">{formatRiel(toRiel(total, rate))}</Text> : null}
          <Text tone="muted" size="sm" className="mt-1">
            {taxRate > 0 ? `Includes VAT ${taxRate}%. ` : ""}Charged at the prices when it was ordered.
          </Text>
        </div>

        <fieldset>
          <legend className="mb-2 font-semibold">Payment</legend>
          <Choice
            label="Payment"
            options={methods.map((m) => ({ value: m, label: paymentLabel[m] }))}
            value={method}
            onChange={setMethod}
          />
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

        <Field
          label="Discount ($)"
          type="number"
          inputMode="decimal"
          min={0}
          max={order.subtotal}
          step="0.01"
          value={discountInput}
          onChange={(e) => setDiscountInput(e.target.value)}
          placeholder="0.00"
        />

        <OrderSerials order={order} value={serials} onChange={setSerials} />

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
      <DiscountApprovalDialog
        open={askingAdmin}
        discount={discount}
        onClose={() => setAskingAdmin(false)}
        onApproved={(approval) => {
          setAskingAdmin(false);
          void take(approval);
        }}
      />
    </>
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
  const [serials, setSerials] = useState<Record<number, string[]>>({});
  const { busy, error, act } = useAction();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    await act(async () => onCompleted(await orders.complete(order.id, { paymentMethod: "QR", serials })), {
      stayBusy: true,
    });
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
      <OrderSerials order={order} value={serials} onChange={setSerials} />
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
