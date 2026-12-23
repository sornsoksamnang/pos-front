"use client";

import { ProductThumb } from "@/components/product-thumb";
import { useState } from "react";
import { errorMessage } from "@/lib/api";
import { sales } from "@/lib/endpoints";
import { formatMoney, paymentLabel, roundMoney } from "@/lib/format";
import type { Receipt } from "@/lib/types";
import { useResource } from "@/lib/use-resource";
import { UndoIcon } from "./icons";
import { ReceiptSlip } from "./receipt";
import { useSession } from "./session-provider";
import { useToast } from "./toast";
import { Button, Dialog, ErrorNote, Field, Notice, Spinner, Text } from "./ui";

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

type Mode = "view" | "refund" | "void";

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
  if (mode === "void") return <VoidForm sale={sale} onCancel={() => setMode("view")} onDone={done} />;

  const canRefund = isAdmin && sale.status !== "REFUNDED" && sale.status !== "VOIDED";
  const canVoid = isAdmin && sale.status === "COMPLETED";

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
          <div className="flex gap-2">
            {canRefund ? (
              <Button variant="ghost" className="flex-1" onClick={() => setMode("refund")}>
                <UndoIcon className="size-[18px]" />
                Refund items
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
  onCancel,
  onDone,
}: {
  sale: Receipt;
  onCancel: () => void;
  onDone: (message: string) => void;
}) {
  const remaining = remainingUnits(sale);
  const [units, setUnits] = useState<Record<number, number>>({});
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const chosen = sale.items.filter((line) => (units[line.productId] ?? 0) > 0);
  const gross = chosen.reduce((sum, line) => sum + line.unitPrice * units[line.productId], 0);
  // The customer gets back what they paid for those units: their share of the discount and the VAT.
  const estimate = sale.subtotal > 0 ? roundMoney((gross * sale.totalAmount) / sale.subtotal) : 0;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const updated = await sales.refund(
        sale.saleId,
        chosen.map((line) => ({
          productId: line.productId,
          numberOfUnit: units[line.productId],
        })),
        reason,
      );
      const given = updated.refunds.at(-1)?.amount ?? estimate;
      onDone(`Refunded ${formatMoney(given)} by ${paymentLabel[sale.paymentMethod].toLowerCase()}. Stock updated.`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Text tone="muted" size="sm">
        Choose what&apos;s coming back. It goes back into stock, and the money is returned by{" "}
        {paymentLabel[sale.paymentMethod].toLowerCase()}.
      </Text>
      <ul className="divide-y divide-line rounded-xl border border-line">
        {sale.items.map((line) => {
          const left = remaining.get(line.productId) ?? 0;
          const value = units[line.productId] ?? 0;
          return (
            <li key={line.productId} className="flex items-center gap-3 px-3 py-2.5">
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
                  onClick={() => setUnits((u) => ({ ...u, [line.productId]: value - 1 }))}
                >
                  −
                </StepButton>
                <span className="w-7 text-center font-semibold tabular-nums">{value}</span>
                <StepButton
                  label={`One more ${line.productName}`}
                  disabled={value >= left}
                  onClick={() => setUnits((u) => ({ ...u, [line.productId]: value + 1 }))}
                >
                  +
                </StepButton>
              </div>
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
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onCancel}>
          Back
        </Button>
        <Button type="submit" variant="primary" className="flex-1" busy={busy} disabled={chosen.length === 0}>
          {chosen.length === 0 ? "Refund" : `Refund ${formatMoney(estimate)}`}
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const units = sale.items.reduce((sum, line) => sum + line.unit, 0);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await sales.void(sale.saleId, reason);
      onDone(`Sale #${sale.saleId} voided. ${units} ${units === 1 ? "item is" : "items are"} back in stock.`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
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
