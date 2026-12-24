"use client";

import { ProductThumb } from "@/components/product-thumb";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { sales } from "@/lib/endpoints";
import { startExchange } from "@/lib/exchange";
import { formatMoney, paymentLabel, payMethods, roundMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { PaymentMethod, Receipt } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { useAction } from "@/lib/use-submit";
import { UndoIcon } from "./icons";
import { ReceiptSlip } from "./receipt";
import { useSession } from "./session-provider";
import { useToast } from "./toast";
import { Button, cx, Dialog, ErrorNote, Field, Notice, SelectField, Spinner, Text } from "./ui";

/** A sale's receipt, with reprint for everyone and refund / void for admins. */
export function SaleDialog({
  saleId,
  onClose,
  onChanged,
}: {
  saleId: number | null;
  onClose: () => void;
  /** Called after a refund or void, so lists behind the dialog can reload. */
  onChanged?: () => void;
}) {
  return (
    <Dialog open={saleId !== null} onClose={onClose} title={`Receipt #${saleId ?? ""}`} width="max-w-sm">
      {saleId !== null ? <SaleDetail key={saleId} saleId={saleId} onChanged={onChanged} /> : null}
    </Dialog>
  );
}

type Mode = "view" | "refund" | "exchange" | "void";

function SaleDetail({ saleId, onChanged }: { saleId: number; onChanged?: () => void }) {
  const { isAdmin } = useSession();
  const toast = useToast();
  const receipt = useResource(String(saleId), () => sales.get(saleId));
  const [mode, setMode] = useState<Mode>("view");

  function done(message: string) {
    toast(message);
    setMode("view");
    receipt.reload();
    onChanged?.();
  }

  if (!receipt.data) {
    return receipt.error ? (
      <ErrorNote>{receipt.error}</ErrorNote>
    ) : (
      <div className="grid place-items-center py-16">
        <Spinner />
      </div>
    );
  }

  const sale = receipt.data;
  if (mode === "refund") return <RefundForm sale={sale} onCancel={() => setMode("view")} onDone={done} />;
  if (mode === "exchange") {
    return <RefundForm exchange sale={sale} onCancel={() => setMode("view")} onDone={done} />;
  }
  if (mode === "void") return <VoidForm sale={sale} onCancel={() => setMode("view")} onDone={done} />;

  const canRefund = isAdmin && sale.status !== "REFUNDED" && sale.status !== "VOIDED";
  const canVoid = isAdmin && sale.status === "COMPLETED" && !sale.exchangeOfSaleId;

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-page py-4">
        <ReceiptSlip receipt={sale} />
      </div>
      <div className="no-print space-y-2">
        <Button onClick={() => window.print()} className="w-full">
          Print receipt
        </Button>
        {canRefund || canVoid ? (
          <div className="flex flex-wrap gap-2">
            {canRefund ? (
              <Button variant="ghost" className="flex-1" onClick={() => setMode("refund")}>
                <UndoIcon className="size-[18px]" />
                {t("Refund items")}
              </Button>
            ) : null}
            {canRefund ? (
              <Button variant="ghost" className="flex-1" onClick={() => setMode("exchange")}>
                Exchange items
              </Button>
            ) : null}
            {canVoid ? (
              <Button variant="danger" className="flex-1" onClick={() => setMode("void")}>
                Void sale
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** IMEI numbers of a line that haven't come back yet. */
function remainingSerials(sale: Receipt, productId: number) {
  const back = new Set(
    sale.refunds.flatMap((r) => r.items.flatMap((i) => (i.productId === productId ? i.serials : []))),
  );
  return (sale.items.find((line) => line.productId === productId)?.serials ?? []).filter((s) => !back.has(s));
}

/** Units of each line that haven't been given back yet. */
function remainingUnits(sale: Receipt) {
  const refunded = new Map<number, number>();
  for (const refund of sale.refunds) {
    for (const item of refund.items) refunded.set(item.productId, (refunded.get(item.productId) ?? 0) + item.units);
  }
  return new Map(sale.items.map((line) => [line.productId, line.unit - (refunded.get(line.productId) ?? 0)]));
}

function RefundForm({
  sale,
  exchange = false,
  onCancel,
  onDone,
}: {
  sale: Receipt;
  /** Settle the value against new goods at the register instead of giving money back. */
  exchange?: boolean;
  onCancel: () => void;
  onDone: (message: string) => void;
}) {
  const router = useRouter();
  const remaining = remainingUnits(sale);
  const paidOneWay = payMethods.some((m) => m === sale.paymentMethod);
  const [method, setMethod] = useState<PaymentMethod>(paidOneWay ? sale.paymentMethod : "CASH");
  const [serials, setSerials] = useState<Record<number, string[]>>({});
  const [units, setUnits] = useState<Record<number, number>>({});
  const [reason, setReason] = useState("");
  const { busy, error, act } = useAction();

  function changeUnits(productId: number, count: number) {
    setUnits((all) => ({ ...all, [productId]: count }));
    setSerials((all) => ({ ...all, [productId]: [] }));
  }

  const chosen = sale.items.filter((line) => (units[line.productId] ?? 0) > 0);
  const gross = chosen.reduce((sum, line) => sum + (line.amount / line.unit) * units[line.productId], 0);
  // The customer gets back what they paid for those units: their share of the discount and the VAT.
  const estimate = sale.subtotal > 0 ? roundMoney((gross * sale.totalAmount) / sale.subtotal) : 0;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const items = chosen.map((line) => ({
      productId: line.productId,
      numberOfUnit: units[line.productId],
      ...(serials[line.productId]?.length ? { serials: serials[line.productId] } : {}),
    }));
    await act(
      async () => {
        if (exchange) {
          const { amount } = await sales.refundQuote(sale.saleId, items);
          startExchange({ saleId: sale.saleId, items, reason, credit: amount });
          router.push("/register");
          return;
        }
        const updated = await sales.refund(sale.saleId, items, reason, method);
        const given = updated.refunds.at(-1)?.amount ?? estimate;
        onDone(`Refunded ${formatMoney(given)} by ${paymentLabel[method].toLowerCase()}. Stock updated.`);
      },
      { stayBusy: true },
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Text tone="muted" size="sm">
        {exchange
          ? "Choose what's coming back. Next, pick what the customer takes instead at the register."
          : "Choose what's coming back. It goes back into stock."}
      </Text>
      <ul className="divide-y divide-line rounded-xl border border-line">
        {sale.items.map((line) => {
          const left = remaining.get(line.productId) ?? 0;
          const value = units[line.productId] ?? 0;
          return (
            <li key={line.productId} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
              <ProductThumb
                product={{
                  name: line.productName,
                  imagePath: line.imagePath,
                }}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{line.productName}</p>
                <Text tone="muted" size="sm">
                  {left === 0 ? "All returned" : `${left} of ${line.unit} can come back`}
                </Text>
              </div>
              <div className="flex items-center gap-1">
                <StepButton
                  label={`One fewer ${line.productName}`}
                  disabled={value === 0}
                  onClick={() => changeUnits(line.productId, value - 1)}
                >
                  −
                </StepButton>
                <span className="w-7 text-center font-semibold tabular-nums">{value}</span>
                <StepButton
                  label={`One more ${line.productName}`}
                  disabled={value >= left}
                  onClick={() => changeUnits(line.productId, value + 1)}
                >
                  +
                </StepButton>
              </div>
              {value > 0 && left > value && line.serials.length > 0 ? (
                <div className="flex w-full flex-wrap gap-1.5">
                  {remainingSerials(sale, line.productId).map((serial) => {
                    const picked = serials[line.productId] ?? [];
                    const on = picked.includes(serial);
                    return (
                      <button
                        key={serial}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          setSerials((all) => ({
                            ...all,
                            [line.productId]: on
                              ? picked.filter((s) => s !== serial)
                              : [...picked, serial].slice(-value),
                          }))
                        }
                        className={cx(
                          "rounded-full border px-2.5 py-1 text-xs font-semibold",
                          on ? "border-brand bg-brand-soft text-brand-strong" : "border-line-strong",
                        )}
                      >
                        {serial}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <Field
        label="Reason"
        required
        maxLength={255}
        placeholder="Faulty, wrong colour, changed mind…"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
      {exchange ? null : (
        <SelectField
          label="Money given back by"
          value={method}
          onChange={(event) => setMethod(event.target.value as PaymentMethod)}
        >
          {payMethods.map((m) => (
            <option key={m} value={m}>
              {t(paymentLabel[m])}
            </option>
          ))}
        </SelectField>
      )}
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onCancel}>
          Back
        </Button>
        <Button type="submit" variant="primary" className="flex-1" busy={busy} disabled={chosen.length === 0}>
          {exchange ? "Continue" : chosen.length === 0 ? "Refund" : `${t("Refund")} ${formatMoney(estimate)}`}
        </Button>
      </div>
    </form>
  );
}

function VoidForm({
  sale,
  onCancel,
  onDone,
}: {
  sale: Receipt;
  onCancel: () => void;
  onDone: (message: string) => void;
}) {
  const [reason, setReason] = useState("");
  const { busy, error, act } = useAction();
  const units = sale.items.reduce((sum, line) => sum + line.unit, 0);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    await act(
      async () => {
        await sales.void(sale.saleId, reason);
        onDone(`Sale #${sale.saleId} voided. ${units} ${units === 1 ? "item is" : "items are"} back in stock.`);
      },
      { stayBusy: true },
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Notice tone="stop" className="text-sm">
        Voiding cancels the whole sale: {units} {units === 1 ? "item goes" : "items go"} back into stock, the{" "}
        {formatMoney(sale.totalAmount)} is returned and the sale stops counting in reports. Use it for mistakes, like a
        sale rung up twice.
      </Notice>
      <Field
        label="Reason"
        required
        maxLength={255}
        placeholder="Rung up twice"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onCancel}>
          Back
        </Button>
        <Button type="submit" variant="danger" className="flex-1" busy={busy}>
          Void sale
        </Button>
      </div>
    </form>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-8 place-items-center rounded-lg border border-line-strong text-lg leading-none font-semibold hover:bg-page disabled:opacity-40"
    >
      {children}
    </button>
  );
}
