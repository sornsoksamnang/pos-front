"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProductThumb } from "@/components/product-thumb";
import { Button, Card, cx, ErrorNote, Field, Notice, Text, TextLink } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { shop } from "@/lib/endpoints";
import { formatMoney, formatRiel, roundMoney, toRiel } from "@/lib/format";
import { useCart } from "../cart";
import { useShopInfo } from "../shop-frame";
import { useShopper } from "../shopper";

export function Checkout() {
  const cart = useCart();
  const info = useShopInfo();
  const router = useRouter();
  const { account } = useShopper();
  // Signed-in shoppers start with their own details; they can still change them for this order.
  const [name, setName] = useState(account?.name ?? "");
  const [phone, setPhone] = useState(account?.phone ?? "");
  const [note, setNote] = useState("");
  const [payNow, setPayNow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const khqr = Boolean(info?.khqr);
  const paying = khqr && payNow;

  const taxRate = info?.taxRate ?? 0;
  const total = roundMoney(cart.subtotal + roundMoney((cart.subtotal * taxRate) / 100));

  async function placeOrder(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const order = await shop.placeOrder({
        name,
        phone,
        note: note || undefined,
        items: cart.lines.map((line) => ({
          productId: line.product.id,
          quantity: line.quantity,
        })),
        payBy: paying ? "KHQR" : "COUNTER",
      });
      cart.rememberOrder(order.code);
      cart.clear();
      router.push(`/shop/order/${order.code}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  if (cart.lines.length === 0) {
    return (
      <main className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Your cart is empty</h1>
        <TextLink href="/shop" className="mt-4 inline-block">
          Back to the shop
        </TextLink>
      </main>
    );
  }

  return (
    <main className="mx-auto grid max-w-5xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_380px]">
      <div>
        <h1 className="mb-1 text-2xl font-bold tracking-tight sm:text-3xl">
          {paying ? "Order for pickup" : "Reserve for pickup"}
        </h1>
        <Text tone="muted" className="mb-6">
          {paying
            ? "Pay now with KHQR from your banking app, then just collect at the counter."
            : "No payment now. We'll call to confirm, then you pay at the counter when you collect."}
        </Text>
        {account ? (
          <Notice tone="go" className="mb-3 text-sm">
            Signed in as <strong>{account.name}</strong>. This order will show under{" "}
            <Link href="/shop/account" className="font-semibold underline">
              My orders
            </Link>
            .
          </Notice>
        ) : (
          <p className="mb-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">
            Have an account? <TextLink href="/shop/account">Sign in</TextLink> to keep track of your orders. Or just
            fill in your details below.
          </p>
        )}
        <Card>
          <form onSubmit={placeOrder} className="space-y-4 p-5">
            <Field
              label="Your name"
              required
              maxLength={100}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Field
              label="Phone"
              type="tel"
              inputMode="tel"
              required
              maxLength={40}
              autoComplete="tel"
              placeholder="012 345 678"
              hint="We call this number when your order is ready."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Field
              label="Note for the shop"
              maxLength={255}
              placeholder="When you'll come, or anything we should know"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-ink-soft">Payment method</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <PayOption
                  checked={paying}
                  disabled={!khqr}
                  onChange={() => setPayNow(true)}
                  title="KHQR (Bakong)"
                  detail={
                    khqr
                      ? "Pay instantly with ABA, ACLEDA, Wing, or any Bakong app."
                      : "Not available right now. Please pay at the counter."
                  }
                  badge="KHQR"
                />
                <PayOption
                  checked={!paying}
                  onChange={() => setPayNow(false)}
                  title="Pay at the counter"
                  detail="Cash, card or QR when you collect your order."
                />
              </div>
            </fieldset>
            {error ? <ErrorNote>{error}</ErrorNote> : null}
            <Button type="submit" variant="primary" busy={busy} className="h-12 w-full text-base">
              {paying ? `Place order and pay ${formatMoney(total)}` : "Place order"}
            </Button>
          </form>
        </Card>
      </div>

      <Card title="Your order" className="self-start">
        <ul className="space-y-3 px-5">
          {cart.lines.map(({ product, quantity }) => (
            <li key={product.id} className="flex items-center gap-3">
              <ProductThumb product={product} size="sm" />
              <span className="min-w-0 flex-1 text-sm">
                <span className="line-clamp-2 font-semibold">{product.name}</span>
                <Text as="span" tone="muted">
                  {quantity} × {formatMoney(product.price)}
                </Text>
              </span>
              <span className="text-sm font-semibold">{formatMoney(product.price * quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1 border-t border-line px-5 py-4 text-sm">
          <div className="flex justify-between">
            <Text as="dt" tone="muted">
              Subtotal
            </Text>
            <dd>{formatMoney(cart.subtotal)}</dd>
          </div>
          {taxRate > 0 ? (
            <div className="flex justify-between">
              <Text as="dt" tone="muted">
                VAT {taxRate}%
              </Text>
              <dd>{formatMoney(total - cart.subtotal)}</dd>
            </div>
          ) : null}
          <div className="flex items-baseline justify-between pt-1">
            <dt className="font-semibold">{paying ? "To pay now" : "To pay in store"}</dt>
            <dd className="text-right">
              <span className="block text-xl font-bold">{formatMoney(total)}</span>
              {info?.exchangeRate ? (
                <Text as="span" tone="muted" className="block">
                  {formatRiel(toRiel(total, info.exchangeRate))}
                </Text>
              ) : null}
            </dd>
          </div>
        </dl>
      </Card>
    </main>
  );
}

function PayOption({
  checked,
  disabled,
  onChange,
  title,
  detail,
  badge,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  title: string;
  detail: string;
  badge?: string;
}) {
  return (
    <label
      className={cx(
        "flex gap-3 rounded-xl border p-3.5 has-focus-visible:outline-2 has-focus-visible:outline-brand",
        disabled
          ? "cursor-not-allowed border-line bg-page opacity-60"
          : checked
            ? "cursor-pointer border-brand bg-brand-soft"
            : "cursor-pointer border-line-strong bg-surface hover:border-brand",
      )}
    >
      <input
        type="radio"
        name="pay"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="mt-1 size-4 accent-brand"
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 font-semibold">
          {title}
          {badge ? (
            <span className="rounded bg-[#e1232e] px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-white">
              {badge}
            </span>
          ) : null}
        </span>
        <Text as="span" tone="muted" size="sm" className="block">
          {detail}
        </Text>
      </span>
    </label>
  );
}
