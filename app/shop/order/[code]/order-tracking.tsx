"use client";

import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { KhqrCard, useKhqrPayment, type KhqrPayment } from "@/components/khqr";
import { ProductThumb } from "@/components/product-thumb";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  cx,
  Dialog,
  ErrorNote,
  Notice,
  Spinner,
  Text,
  TextLink,
  type Tone,
} from "@/components/ui";
import { shop } from "@/lib/endpoints";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { OrderStatus, ShopOrder } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { useShopInfo } from "../../shop-frame";
import { useShopper } from "../../shopper";

const steps: { status: OrderStatus; label: string; detail: string }[] = [
  {
    status: "PENDING",
    label: "Order placed",
    detail: "We've got it and will call you shortly.",
  },
  {
    status: "CONFIRMED",
    label: "Confirmed",
    detail: "We're setting your items aside.",
  },
  {
    status: "READY",
    label: "Ready to collect",
    detail: "Come to the counter and give your order code.",
  },
  {
    status: "COMPLETED",
    label: "Collected",
    detail: "Thank you for shopping with us.",
  },
];

export function OrderTracking() {
  const { code } = useParams<{ code: string }>();
  const info = useShopInfo();
  const [tick, setTick] = useState(0);
  const order = useResource(`order|${code}|${tick}`, () => shop.track(code));

  // Check again every 30 seconds while the page is open, so "Ready to collect" shows up without a reload.
  useEffect(() => {
    const timer = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!order.data) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        {order.error ? <ErrorNote>{order.error}</ErrorNote> : <Spinner />}
      </main>
    );
  }

  const o = order.data;
  const reached = steps.findIndex((s) => s.status === o.status);

  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-8 sm:px-6">
      <OrderReceipt order={o} onPaid={() => setTick((t) => t + 1)} />

      <Card>
        {o.status === "CANCELLED" ? (
          <div className="p-5">
            <Text tone="stop" size="lg" weight="bold">
              This order was cancelled
            </Text>
            {o.cancelReason ? <p className="mt-1">{o.cancelReason}</p> : null}
            {info?.phone ? (
              <Text tone="muted" className="mt-2">
                Questions? Call us on {info.phone}.
              </Text>
            ) : null}
          </div>
        ) : (
          <ol className="p-5">
            {steps.map((step, index) => {
              const done = index <= reached;
              const current = index === reached;
              return (
                <li key={step.status} className="relative flex gap-4 pb-6 last:pb-0">
                  {index < steps.length - 1 ? (
                    <span
                      aria-hidden
                      className={cx(
                        "absolute top-7 left-[13px] h-[calc(100%-1.75rem)] w-0.5",
                        index < reached ? "bg-brand" : "bg-line",
                      )}
                    />
                  ) : null}
                  <span
                    aria-hidden
                    className={cx(
                      "grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold",
                      done ? "bg-brand text-white" : "border-2 border-line bg-surface text-muted",
                    )}
                  >
                    {done ? "✓" : index + 1}
                  </span>
                  <div>
                    <p className={cx("font-semibold", !done && "text-muted")}>
                      {step.label}
                      {current ? <span className="sr-only"> (current step)</span> : null}
                    </p>
                    {current ? <Text tone="muted">{step.detail}</Text> : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      <Card title="Items">
        <ul className="divide-y divide-line px-5 text-sm">
          {o.items.map((item) => (
            <li key={item.productId} className="flex items-center gap-3 py-2.5">
              <ProductThumb
                product={{
                  name: item.productName,
                  imagePath: item.imagePath,
                }}
                size="sm"
              />
              <span className="min-w-0 flex-1">
                {item.quantity} × {item.productName}
              </span>
              <span className="font-semibold">{formatMoney(item.amount)}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-baseline justify-between border-t border-line px-5 py-4">
          <span className="font-semibold">
            {o.paidAt ? "Paid" : o.payBy === "KHQR" ? "To pay by KHQR" : "To pay in store"}
          </span>
          <span className="text-right">
            <span className="block text-xl font-bold">{formatMoney(o.estimatedTotal)}</span>
            {o.taxRate > 0 ? (
              <Text as="span" tone="muted" size="sm" className="block">
                VAT {o.taxRate}% included
              </Text>
            ) : null}
          </span>
        </div>
        {o.note ? (
          <Text tone="muted" size="sm" className="border-t border-line px-5 py-3">
            Your note: {o.note}
          </Text>
        ) : null}
      </Card>

      {info?.address ? (
        <Text tone="muted">
          Collect at {info.storeName}, {info.address}
          {info.phone ? `. Tel ${info.phone}` : ""}.
        </Text>
      ) : null}
      <TextLink href="/shop" className="inline-block">
        Back to the shop
      </TextLink>
    </main>
  );
}

const isOpen = (status: OrderStatus) => status === "PENDING" || status === "CONFIRMED" || status === "READY";

/**
 * The top of the order page, like a receipt: order number, how it's paid, and the total.
 * An order the shopper chose to pay by KHQR opens the QR in a popup straight away, and the popup turns into
 * "Payment successful" once Bakong confirms it, even if the shopper had closed it.
 */
function OrderReceipt({ order, onPaid }: { order: ShopOrder; onPaid: () => void }) {
  const info = useShopInfo();
  const { account } = useShopper();
  const [modalOpen, setModalOpen] = useState(false);
  const [justPaid, setJustPaid] = useState(false);
  const started = useRef(false);
  const khqr = useKhqrPayment({
    create: () => shop.payByKhqr(order.code),
    // There's always a QR by the time it's checked: create made it.
    check: async (shown) => (await shop.khqr(order.code)) ?? shown,
    onPaid: () => {
      setJustPaid(true);
      setModalOpen(true);
      onPaid();
    },
  });
  const { start } = khqr;

  const paid = order.paidAt !== null;
  const canPayKhqr = !paid && isOpen(order.status) && Boolean(info?.khqr);
  const waitingForKhqr = order.payBy === "KHQR" && !paid && isOpen(order.status);

  // Chose KHQR at checkout: show the QR at once, as CEC-Electronic does.
  useEffect(() => {
    if (started.current || !waitingForKhqr || !info?.khqr) return;
    started.current = true;
    setModalOpen(true);
    start();
  }, [waitingForKhqr, info?.khqr, start]);

  function openPayment() {
    setModalOpen(true);
    if (!started.current || khqr.payment === null) {
      started.current = true;
      start();
    }
  }

  const status: { label: string; tone: Tone } = paid
    ? { label: "Paid", tone: "go" }
    : order.status === "CANCELLED"
      ? { label: "Cancelled", tone: "stop" }
      : order.payBy === "KHQR"
        ? { label: "Pending", tone: "warn" }
        : { label: "Pay when you collect", tone: "neutral" };

  return (
    <>
      <Card>
        {order.status !== "CANCELLED" ? (
          <div className="border-b border-line px-5 py-6 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-brand-soft text-2xl text-brand-strong">
              ✓
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight">Order placed successfully!</h1>
            <Text tone="muted">Thank you, {order.customerName}. We&apos;ve received your order.</Text>
          </div>
        ) : null}
        <dl className="space-y-3 px-5 py-5">
          <div className="text-center">
            <Text as="dt" tone="muted" size="sm">
              Order number
            </Text>
            <dd className="text-3xl font-bold tracking-[0.12em] tabular-nums">{order.code}</dd>
            <Text as="dd" tone="muted" size="sm">
              Placed {formatDateTime(order.createdAt)} ({order.phone}). Keep this code to check on your order.
            </Text>
          </div>
          <Row label="Payment method">{order.payBy === "KHQR" || paid ? "KHQR (Bakong)" : "Pay at the counter"}</Row>
          <Row label="Payment status">
            <Badge tone={status.tone} size="md">
              ● {status.label}
            </Badge>
          </Row>
          <Row label="Total" strong>
            {formatMoney(paid ? order.paidAmount : order.estimatedTotal)}
          </Row>
        </dl>
        {waitingForKhqr ? (
          <Notice tone="warn" className="mx-5 mb-5 text-sm">
            Please scan the KHQR code and pay. This page updates automatically once payment is confirmed.
          </Notice>
        ) : paid ? (
          <Notice tone="go" className="mx-5 mb-5 text-sm">
            Payment received on {formatDateTime(order.paidAt!)}. Nothing more to pay when you collect.
          </Notice>
        ) : null}
        <div className="flex flex-wrap gap-2 border-t border-line px-5 py-4">
          {canPayKhqr && !modalOpen ? (
            <Button variant="primary" onClick={openPayment}>
              {order.payBy === "KHQR" ? "Pay with KHQR" : "Pay now with KHQR instead"}
            </Button>
          ) : null}
          <ButtonLink href="/shop">Continue shopping</ButtonLink>
          {account ? (
            <ButtonLink href="/shop/account" variant="ghost">
              View my orders
            </ButtonLink>
          ) : null}
        </div>
      </Card>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={justPaid ? "Payment successful" : `Pay with KHQR — ${formatMoney(order.estimatedTotal)}`}
        width="max-w-sm"
      >
        {justPaid && khqr.payment ? (
          <PaidBody order={order} amount={khqr.payment.amount} onContinue={() => setModalOpen(false)} />
        ) : (
          <PayBody order={order} khqr={khqr} onClose={() => setModalOpen(false)} />
        )}
      </Dialog>
    </>
  );
}

function Row({ label, strong, children }: { label: string; strong?: boolean; children: React.ReactNode }) {
  return (
    <div className={cx("flex items-center justify-between gap-4 border-t border-line pt-3", strong && "text-lg")}>
      <Text as="dt" tone="muted">
        {label}
      </Text>
      <dd className={cx("text-right", strong ? "text-xl font-bold" : "font-semibold")}>{children}</dd>
    </div>
  );
}

function countdown(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

/** The QR, its countdown, and what to do when it runs out. */
function PayBody({ order, khqr, onClose }: { order: ShopOrder; khqr: KhqrPayment; onClose: () => void }) {
  const payment = khqr.payment;
  if (!payment) {
    return (
      <div className="space-y-4">
        {khqr.error ? (
          <ErrorNote>{khqr.error}</ErrorNote>
        ) : (
          <div className="grid place-items-center py-12">
            <Spinner className="size-6" />
          </div>
        )}
        <Button className="w-full" onClick={onClose}>
          Close
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <dl className="space-y-1.5 rounded-xl bg-page px-4 py-3 text-sm">
        <div className="flex justify-between">
          <Text as="dt" tone="muted">
            Order
          </Text>
          <dd className="font-semibold">{order.code}</dd>
        </div>
        <div className="flex justify-between">
          <Text as="dt" tone="muted">
            Amount
          </Text>
          <dd className="font-semibold">{formatMoney(payment.amount)}</dd>
        </div>
      </dl>

      {khqr.expired ? (
        <div className="space-y-3 py-2 text-center">
          <p className="font-bold">This QR code has expired</p>
          {khqr.lastChecks ? (
            <Text tone="muted" size="sm" className="flex items-center justify-center gap-2">
              <Spinner /> Checking for a payment made just in time…
            </Text>
          ) : (
            <Text tone="muted" size="sm">
              Generate a new one to pay. If you already paid, no need to pay again.
            </Text>
          )}
          <div className="flex gap-2">
            <Button variant="primary" className="flex-1" busy={khqr.starting} onClick={khqr.start}>
              Generate new QR
            </Button>
            <Button className="flex-1" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <>
          <KhqrCard payment={payment} secondsLeft={khqr.secondsLeft} expired={false} hideCountdown />
          <p className="text-center font-bold">
            QR expires in <span className="tabular-nums">{countdown(khqr.secondsLeft)}</span>
          </p>
          <Text tone="muted" size="sm" className="text-center">
            Scan with ABA, ACLEDA, Wing, Bakong, or any KHQR-supported app.
            <br />
            <strong className="text-ink">Amount {formatMoney(payment.amount)} is fixed — cannot be changed.</strong>
          </Text>
          <Button className="w-full" onClick={onClose}>
            Close
          </Button>
        </>
      )}

      {khqr.error ? <ErrorNote>{khqr.error}</ErrorNote> : null}
      {!khqr.expired ? (
        <p className="flex items-center justify-center gap-2 rounded-xl bg-page px-4 py-2.5 text-sm text-muted">
          <Spinner /> Waiting for payment confirmation…
        </p>
      ) : null}
    </div>
  );
}

function PaidBody({ order, amount, onContinue }: { order: ShopOrder; amount: number; onContinue: () => void }) {
  return (
    <div className="space-y-4 text-center">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-brand-soft text-3xl text-brand-strong">
        ✓
      </span>
      <div>
        <p className="text-lg font-bold">Payment successful!</p>
        <Text tone="muted">
          Order <strong className="text-ink">{order.code}</strong> — {formatMoney(amount)} paid via KHQR.
        </Text>
      </div>
      <Button variant="primary" className="w-full" onClick={onContinue}>
        Continue
      </Button>
    </div>
  );
}
