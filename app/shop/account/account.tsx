"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ProductThumb } from "@/components/product-thumb";
import { Badge, Button, Card, cx, ErrorNote, Field, Notice, Spinner, Text, TextLink, type Tone } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { shopAccount } from "@/lib/endpoints";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { OrderStatus, ShopOrder } from "@/lib/types";
import { loadShopSession } from "@/lib/shop-session";
import { useResource } from "@/lib/use-resource";
import { useShopper } from "../shopper";

/** What a shopper reads for each status; staff see their own wording on the Orders screen. */
const statusText: Record<OrderStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "Placed", tone: "neutral" },
  CONFIRMED: { label: "Confirmed", tone: "go" },
  READY: { label: "Ready to collect", tone: "warn" },
  COMPLETED: { label: "Collected", tone: "neutral" },
  CANCELLED: { label: "Cancelled", tone: "stop" },
};

export function Account() {
  const { account } = useShopper();
  return account ? <AccountHome /> : <SignInOrRegister />;
}

function SignInOrRegister() {
  const { signIn } = useShopper();
  const [mode, setMode] = useState<"sign-in" | "register">("sign-in");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const registering = mode === "register";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      signIn(
        registering
          ? await shopAccount.register({ name, phone, password })
          : await shopAccount.login({ phone, password }),
      );
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-10 sm:py-16">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
        {registering ? "Create your account" : "Sign in"}
      </h1>
      <Text tone="muted" className="mt-1 mb-6">
        {registering
          ? "Keep all your orders in one place, and check out faster next time."
          : "See your orders and check out faster."}
      </Text>

      <div role="tablist" className="mb-4 grid grid-cols-2 rounded-xl bg-line/60 p-1 text-sm font-semibold">
        {(["sign-in", "register"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={mode === tab}
            onClick={() => {
              setMode(tab);
              setError("");
            }}
            className={cx(
              "h-9 rounded-[10px] transition-colors",
              mode === tab ? "bg-surface text-ink shadow-card" : "text-ink-soft hover:text-ink",
            )}
          >
            {tab === "sign-in" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>

      <Card>
        <form onSubmit={submit} className="space-y-4 p-5">
          {registering ? (
            <Field
              label="Your name"
              required
              maxLength={100}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          ) : null}
          <Field
            label="Phone"
            type="tel"
            inputMode="tel"
            required
            maxLength={40}
            autoComplete="tel"
            placeholder="012 345 678"
            hint={registering ? "You sign in with this number, and we call it when an order is ready." : undefined}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <Field
            label="Password"
            type="password"
            required
            minLength={registering ? 8 : undefined}
            maxLength={100}
            autoComplete={registering ? "new-password" : "current-password"}
            hint={registering ? "At least 8 characters." : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" variant="primary" busy={busy} className="h-12 w-full text-base">
            {registering ? "Create account" : "Sign in"}
          </Button>
        </form>
      </Card>

      <Text tone="muted" size="sm" className="mt-6 text-center">
        You can also order without an account. <TextLink href="/shop">Back to the shop</TextLink>
      </Text>
    </main>
  );
}

function AccountHome() {
  const { account, signOut } = useShopper();
  const params = useSearchParams();
  const router = useRouter();
  const tab = params.get("tab") === "settings" ? "settings" : "orders";

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Text tone="muted">Signed in as</Text>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{account?.name}</h1>
          <Text tone="muted">{account?.phone}</Text>
        </div>
        <Button
          variant="ghost"
          onClick={() => {
            signOut();
            router.push("/shop");
          }}
        >
          Sign out
        </Button>
      </div>

      <div role="tablist" className="flex gap-1 border-b border-line">
        {(
          [
            ["orders", "My orders", "/shop/account"],
            ["settings", "Settings", "/shop/account?tab=settings"],
          ] as const
        ).map(([id, label, href]) => (
          <Link
            key={id}
            href={href}
            replace
            role="tab"
            aria-selected={tab === id}
            className={cx(
              "-mb-px border-b-2 px-4 py-2.5 font-semibold transition-colors",
              tab === id ? "border-brand text-ink" : "border-transparent text-ink-soft hover:text-ink",
            )}
          >
            {label}
          </Link>
        ))}
      </div>

      {tab === "settings" ? <Settings /> : <MyOrders />}
    </main>
  );
}

function MyOrders() {
  const orders = useResource("shop-my-orders", shopAccount.orders);

  return (
    <section>
      <ErrorNote>{orders.error}</ErrorNote>
      {!orders.data && !orders.error ? <Spinner /> : null}
      {orders.data?.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-12 text-center">
          <p className="font-semibold">No orders yet.</p>
          <Text tone="muted" className="mt-1">
            Orders you place while signed in show up here.
          </Text>
          <TextLink href="/shop" className="mt-4 inline-block">
            Start shopping
          </TextLink>
        </div>
      ) : (
        <ul className="space-y-3">
          {orders.data?.map((order) => (
            <li key={order.code}>
              <OrderRow order={order} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Settings() {
  const { account, signIn } = useShopper();
  return (
    <div className="grid gap-6">
      <SettingsForm
        title="Your name"
        submitLabel="Save name"
        done="Name saved."
        fields={(values, set) => (
          <Field
            label="Name"
            required
            maxLength={100}
            autoComplete="name"
            value={values.name ?? account?.name ?? ""}
            onChange={(e) => set("name", e.target.value)}
          />
        )}
        onSubmit={async (values) => {
          const updated = await shopAccount.rename(values.name ?? account?.name ?? "");
          const session = loadShopSession();
          if (session) signIn({ ...session, account: updated });
        }}
      />
      <SettingsForm
        title="Password"
        submitLabel="Change password"
        done="Password changed. Use the new one next time you sign in."
        resetAfter
        fields={(values, set) => (
          <>
            <Field
              label="Current password"
              type="password"
              required
              autoComplete="current-password"
              value={values.current ?? ""}
              onChange={(e) => set("current", e.target.value)}
            />
            <Field
              label="New password"
              type="password"
              required
              minLength={8}
              maxLength={100}
              autoComplete="new-password"
              hint="At least 8 characters."
              value={values.next ?? ""}
              onChange={(e) => set("next", e.target.value)}
            />
          </>
        )}
        onSubmit={(values) => shopAccount.changePassword(values.current ?? "", values.next ?? "")}
      />
      <Text tone="muted" size="sm">
        Your phone number is how you sign in. To change it, call the shop.
      </Text>
    </div>
  );
}

function SettingsForm({
  title,
  submitLabel,
  done,
  resetAfter,
  fields,
  onSubmit,
}: {
  title: string;
  submitLabel: string;
  done: string;
  resetAfter?: boolean;
  fields: (values: Record<string, string>, set: (key: string, value: string) => void) => React.ReactNode;
  onSubmit: (values: Record<string, string>) => Promise<unknown>;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  return (
    <Card title={title}>
      <form
        className="space-y-4 px-5 pb-5"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          setSaved("");
          try {
            await onSubmit(values);
            setSaved(done);
            if (resetAfter) setValues({});
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        {fields(values, (key, value) => {
          setSaved("");
          setValues((current) => ({ ...current, [key]: value }));
        })}
        <ErrorNote>{error}</ErrorNote>
        {saved ? (
          <Notice role="status" tone="go" className="text-sm">
            {saved}
          </Notice>
        ) : null}
        <Button type="submit" variant="primary" busy={busy}>
          {submitLabel}
        </Button>
      </form>
    </Card>
  );
}

function OrderRow({ order }: { order: ShopOrder }) {
  const status = statusText[order.status];
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <Link
      href={`/shop/order/${order.code}`}
      className="block rounded-2xl border border-line bg-surface p-4 shadow-card transition-colors hover:border-line-strong"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold tracking-[0.08em] tabular-nums">{order.code}</span>
        <Badge tone={status.tone} size="md">
          {status.label}
        </Badge>
      </div>
      <div className="mt-3 flex items-center gap-2">
        {order.items.slice(0, 4).map((item) => (
          <ProductThumb
            key={item.productId}
            product={{
              name: item.productName,
              imagePath: item.imagePath,
            }}
            size="sm"
          />
        ))}
        <Text tone="muted" size="sm" className="ml-1 min-w-0 flex-1 truncate">
          {order.items.map((item) => item.productName).join(", ")}
        </Text>
      </div>
      <div className="mt-3 flex items-baseline justify-between text-sm">
        <Text as="span" tone="muted">
          {formatDateTime(order.createdAt)} · {units} {units === 1 ? "item" : "items"}
        </Text>
        <span className="text-base font-bold">{formatMoney(order.estimatedTotal)}</span>
      </div>
    </Link>
  );
}
